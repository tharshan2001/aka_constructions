"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { JsonSchema } from "@/lib/admin-api";
import { ImageField } from "./ImageField";
import { Pager } from "./Pager";
import { fieldLabel, humanize, lastKey } from "./labels";

type Errors = Record<string, string>;
type Props = { quietLabel?: boolean; schema: JsonSchema; value: unknown; onChange: (next: unknown) => void; path: string; label: string; errors: Errors };

const LONG_TEXT = /description|body|quote|blurb|message|answer|overview|challenge|result|detail/i;

/** A blank value that matches the schema, used by "Add". */
export function blank(schema: JsonSchema): unknown {
  if (schema.enum) return schema.enum[0];
  switch (schema.type) {
    case "number":
    case "integer":
      return 0;
    case "boolean":
      return false;
    case "array":
      return [];
    case "object":
      return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([k, s]) => [k, blank(s)]));
    default:
      return "";
  }
}

/** New list entries that have a numeric id get the next free one, so they are valid straight away. */
export function withNextId(entry: unknown, items: unknown[]) {
  if (!entry || typeof entry !== "object" || !("id" in entry)) return entry;
  const max = Math.max(0, ...items.map((i) => (i && typeof i === "object" && typeof (i as { id?: unknown }).id === "number" ? (i as { id: number }).id : 0)));
  return { ...entry, id: max + 1 };
}

export function SchemaForm(props: Props) {
  const { schema } = props;
  if (schema.enum) return <EnumField {...props} />;
  if (schema.type === "object") return <ObjectField {...props} />;
  if (schema.type === "array") return <ArrayField {...props} />;
  if (schema.type === "number" || schema.type === "integer") return <NumberField {...props} />;
  if (schema.type === "string") return <TextField {...props} />;
  return null;
}

function Field({ id, label, error, quiet, children }: { id: string; label: string; error?: string; quiet?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className={quiet ? "sr-only" : undefined}>
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Fields that hold a picture: image, avatar, poster, and the entries of a gallery. */
export function isImagePath(path: string) {
  return /^(image|avatar|poster|gallery)$/i.test(lastKey(path));
}

function TextField({ schema, value, onChange, path, label, errors, quietLabel }: Props) {
  const id = useId();
  if (isImagePath(path)) {
    return <ImageField value={typeof value === "string" ? value : ""} onChange={onChange} label={label} error={errors[path]} quietLabel={quietLabel} />;
  }
  const text = typeof value === "string" ? value : "";
  const long = LONG_TEXT.test(lastKey(path)) || text.length > 90;
  const common = {
    id,
    value: text,
    "aria-invalid": !!errors[path],
    "aria-describedby": errors[path] ? `${id}-error` : undefined,
    maxLength: schema.maxLength,
  };
  return (
    <Field id={id} label={label} error={errors[path]} quiet={quietLabel}>
      {long ? (
        <Textarea {...common} rows={Math.min(8, Math.max(3, Math.ceil(text.length / 70)))} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input {...common} type={schema.format === "email" ? "email" : "text"} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}

function NumberField({ schema, value, onChange, path, label, errors }: Props) {
  const id = useId();
  return (
    <Field id={id} label={label} error={errors[path]}>
      <Input
        id={id}
        type="number"
        inputMode={schema.type === "integer" ? "numeric" : "decimal"}
        value={typeof value === "number" ? value : ""}
        aria-invalid={!!errors[path]}
        aria-describedby={errors[path] ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      />
    </Field>
  );
}

function EnumField({ schema, value, onChange, path, label, errors }: Props) {
  const id = useId();
  return (
    <Field id={id} label={label} error={errors[path]}>
      <Select value={typeof value === "string" ? value : ""} onValueChange={onChange}>
        <SelectTrigger id={id} aria-invalid={!!errors[path]}>
          <SelectValue placeholder="Choose one" />
        </SelectTrigger>
        <SelectContent>
          {schema.enum!.map((option) => (
            <SelectItem key={option} value={option}>
              {humanize(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

const WIDE_KEYS = /image|avatar|poster|url|link|endpoint|email|name$|title$|question/i;

/** Short fields share a row; long text, links, nested groups and lists take the full width. */
function wide(key: string, schema: JsonSchema) {
  return schema.type === "object" || schema.type === "array" || LONG_TEXT.test(key) || (schema.type === "string" && WIDE_KEYS.test(key));
}

/** Two fields side by side once the form itself is wide enough, whatever sits next to it. */
const TWO_COLUMNS = "[@container_(min-width:32rem)]:grid-cols-2";

function ObjectField({ schema, value, onChange, path, label, errors }: Props) {
  const current = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  // A row id is a system key: editors never need it, and changing it could break links between records.
  // On/off values (a hidden project) have their own buttons outside the form.
  const entries = Object.entries(schema.properties ?? {}).filter(([key, child]) => child.type !== "boolean" && !(path && key === "id" && (child.type === "number" || child.type === "integer")));
  // A short field left alone in its row takes the whole row, so the grid never has a stray half-width box.
  const alone = new Set<string>();
  let waiting: string | null = null;
  for (const [key, child] of entries) {
    if (wide(key, child)) {
      if (waiting) alone.add(waiting);
      waiting = null;
    } else if (waiting) waiting = null;
    else waiting = key;
  }
  if (waiting) alone.add(waiting);

  const fields = entries.map(([key, child]) => (
    <div key={key} className={wide(key, child) || alone.has(key) ? "col-span-full min-w-0" : "min-w-0"}>
      <SchemaForm
        schema={child}
        value={current[key]}
        path={path ? `${path}.${key}` : key}
        label={!path && key === "items" ? label : fieldLabel(path ? `${path}.${key}` : key)}
        errors={errors}
        onChange={(next) => onChange({ ...current, [key]: next })}
      />
    </div>
  ));
  // The root object has no frame; nested groups are set apart by a rule, not another box.
  if (!path || !label) return <div className={`grid gap-5 ${TWO_COLUMNS}`}>{fields}</div>;
  return (
    <fieldset className={`grid min-w-0 gap-5 border-t pt-4 ${TWO_COLUMNS}`}>
      <legend className="pr-2 text-sm font-semibold">{label}</legend>
      {fields}
    </fieldset>
  );
}

/** What one list entry is called to an editor, where the plain plural-trimming guess would be wrong. */
const LIST_PAGE_SIZE = 10;
const ITEM_NAMES: Record<string, string> = { faq: "question", gallery: "photo", photos: "photo", scope: "item", milestones: "milestone", faqs: "question", steps: "step" };

function ArrayField({ schema, value, onChange, path, label, errors }: Props) {
  const items = Array.isArray(value) ? value : [];
  const itemSchema = schema.items ?? { type: "string" as const };
  const simple = itemSchema.type !== "object" && itemSchema.type !== "array";
  // The words "Add photo" and "2 photos" come from the field's own name, not from its longer label.
  const lower = (path === "items" ? label : humanize(lastKey(path))).toLowerCase();
  const named = ITEM_NAMES[lower];
  const singular = named ?? (lower.endsWith("ies") ? `${lower.slice(0, -3)}y` : lower.endsWith("sses") ? lower.slice(0, -2) : lower.endsWith("ss") ? lower : lower.replace(/s$/, ""));
  const plural = named ? `${named}s` : lower;
  const [bulk, setBulk] = useState<{ open: boolean; n: number } | null>(null);
  const [listPage, setListPage] = useState(1);

  const move = (from: number, to: number) => {
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };
  const minItems = schema.minItems ?? 0;

  // The top-level list is the whole page, so it needs no frame; nested lists are set apart by a rule.
  const top = !path.includes(".");
  // A long top-level list is shown ten entries at a time. Indexes stay real, so reordering and errors still line up.
  const paged = top && !simple && items.length > LIST_PAGE_SIZE;
  const lastPage = Math.max(1, Math.ceil(items.length / LIST_PAGE_SIZE));
  const current = Math.min(listPage, lastPage);
  const from = paged ? (current - 1) * LIST_PAGE_SIZE : 0;
  const to = paged ? from + LIST_PAGE_SIZE : items.length;
  const firstError = items.findIndex((_, i) => Object.keys(errors).some((k) => k === `${path}.${i}` || k.startsWith(`${path}.${i}.`)));
  const errorElsewhere = paged && firstError >= 0 && (firstError < from || firstError >= to);
  return (
    <fieldset className={top ? "grid min-w-0 gap-3" : "grid min-w-0 gap-3 border-t pt-4"}>
      <legend className={top ? "sr-only" : "pr-2 text-sm font-semibold"}>{label}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {top ? `${items.length} ${items.length === 1 ? singular : plural} on the website` : <span className="sr-only">{items.length} {items.length === 1 ? singular : plural}</span>}
          {!top && <span aria-hidden="true">({items.length})</span>}
        </p>
        {!simple && items.length > 3 && (
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setBulk({ open: true, n: (bulk?.n ?? 0) + 1 })}>
              Expand all
            </Button>
            <Button type="button" variant="ghost" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setBulk({ open: false, n: (bulk?.n ?? 0) + 1 })}>
              Collapse all
            </Button>
          </div>
        )}
      </div>
      {errors[path] && (
        <p role="alert" className="text-sm text-destructive">
          {errors[path]}
        </p>
      )}
      {errorElsewhere && (
        <Button type="button" variant="outline" className="justify-self-start text-destructive" onClick={() => setListPage(Math.floor(firstError / LIST_PAGE_SIZE) + 1)}>
          A problem is on another page: go to {singular} {firstError + 1}
        </Button>
      )}
      {items.map((item, index) => index < from || index >= to ? null : (
        <ArrayItem
          key={`${index}-${bulk?.n ?? 0}`}
          index={index}
          count={items.length}
          singular={singular}
          item={item}
          itemSchema={itemSchema}
          simple={simple}
          path={`${path}.${index}`}
          errors={errors}
          canRemove={items.length > minItems}
          startOpen={simple || (bulk ? bulk.open : items.length <= 3)}
          onMove={(to) => move(index, to)}
          onRemove={() => onChange(items.filter((_, i) => i !== index))}
          onChange={(next) => onChange(items.map((existing, i) => (i === index ? next : existing)))}
        />
      ))}
      <Button size="sm" type="button" variant="outline" className="min-h-11 justify-self-start sm:min-h-8" onClick={() => {
        onChange([...items, withNextId(blank(itemSchema), items)]);
        // Jump to the page that holds the new entry.
        if (paged || items.length + 1 > LIST_PAGE_SIZE) setListPage(Math.ceil((items.length + 1) / LIST_PAGE_SIZE));
      }}>
        <Plus /> Add {singular}
      </Button>
      {paged && <Pager page={current} pageSize={LIST_PAGE_SIZE} total={items.length} noun={plural} onPage={setListPage} />}
    </fieldset>
  );
}

const SUMMARY_KEYS = ["title", "name", "label", "question", "quote"];

/** A one-line name for a list entry, so a collapsed card still says what it is. */
function summary(item: unknown): string {
  if (item && typeof item === "object") {
    for (const key of SUMMARY_KEYS) {
      const v = (item as Record<string, unknown>)[key];
      if (typeof v === "string" && v.trim()) return v.length > 60 ? `${v.slice(0, 60)}...` : v;
    }
  }
  return "";
}

type ItemProps = {
  index: number;
  count: number;
  singular: string;
  item: unknown;
  itemSchema: JsonSchema;
  simple: boolean;
  path: string;
  errors: Errors;
  canRemove: boolean;
  startOpen: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
  onChange: (next: unknown) => void;
};

function ArrayItem({ index, count, singular, item, itemSchema, simple, path, errors, canRemove, startOpen, onMove, onRemove, onChange }: ItemProps) {
  const [open, setOpen] = useState(startOpen);
  const [confirming, setConfirming] = useState(false);
  // A field error inside a collapsed card must not stay hidden.
  const hasError = Object.keys(errors).some((key) => key === path || key.startsWith(`${path}.`));
  const expanded = open || hasError;
  const name = summary(item);
  const target = name ? `"${name}"` : `${singular} ${index + 1}`;
  const icon = "size-11 sm:size-9";
  return (
    <Collapsible open={expanded} onOpenChange={setOpen} className="min-w-0 rounded-md border bg-card">
      <div className="flex items-center justify-between gap-2 p-1 pl-3">
        {simple ? (
          <span className="text-sm font-medium">
            {humanize(singular)} {index + 1}
          </span>
        ) : (
          <CollapsibleTrigger className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md py-1 text-left text-sm font-medium hover:text-primary sm:min-h-9" aria-label={`${expanded ? "Collapse" : "Expand"} ${singular} ${index + 1}`}>
            <ChevronRight className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`} aria-hidden="true" />
            <span className="shrink-0 text-muted-foreground">#{index + 1}</span>
            <span className="truncate">{name || humanize(singular)}</span>
            {hasError && <span className="shrink-0 rounded bg-destructive px-1.5 text-xs text-destructive-foreground">Needs attention</span>}
          </CollapsibleTrigger>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className={icon} aria-label={`Move ${singular} ${index + 1} up`} disabled={index === 0} onClick={() => onMove(index - 1)}>
            <ArrowUp />
          </Button>
          <Button type="button" variant="ghost" size="icon" className={icon} aria-label={`Move ${singular} ${index + 1} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
            <ArrowDown />
          </Button>
          {/* Set apart from the move arrows so a slip of the thumb cannot hit it. */}
          <Button type="button" variant="ghost" size="icon" className={`${icon} ml-3 text-destructive hover:text-destructive`} aria-label={`Remove ${singular} ${index + 1}`} disabled={!canRemove} onClick={() => (simple ? onRemove() : setConfirming(true))}>
            <Trash2 />
          </Button>
        </div>
      </div>
      <CollapsibleContent className="border-t p-3">
        <SchemaForm
          schema={itemSchema}
          value={item}
          path={path}
          label={simple ? `${humanize(singular)} ${index + 1}` : ""}
          quietLabel={simple}
          errors={errors}
          onChange={onChange}
        />
      </CollapsibleContent>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {target}?</DialogTitle>
            <DialogDescription>It is taken out of this page now. Nothing is lost until you save, and you can use Discard to bring everything back.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirming(false);
                onRemove();
              }}
            >
              Remove {singular}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Collapsible>
  );
}
