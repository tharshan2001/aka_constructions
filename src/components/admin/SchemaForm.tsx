"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { JsonSchema } from "@/lib/admin-api";
import { ImageField } from "./ImageField";

type Errors = Record<string, string>;
type Props = { quietLabel?: boolean; schema: JsonSchema; value: unknown; onChange: (next: unknown) => void; path: string; label: string; errors: Errors };

const LONG_TEXT = /description|body|quote|blurb|message/i;

/** "headingLine1" -> "Heading line 1" */
export function humanize(key: string) {
  const spaced = key.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/[_-]/g, " ").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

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
function withNextId(entry: unknown, items: unknown[]) {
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
  const parts = path.split(".").filter((p) => !/^\d+$/.test(p));
  return /^(image|avatar|poster|gallery)$/i.test(parts[parts.length - 1] ?? "");
}

function TextField({ schema, value, onChange, path, label, errors, quietLabel }: Props) {
  const id = useId();
  if (isImagePath(path)) {
    return <ImageField value={typeof value === "string" ? value : ""} onChange={onChange} label={label} error={errors[path]} quietLabel={quietLabel} />;
  }
  const text = typeof value === "string" ? value : "";
  const long = LONG_TEXT.test(label) || text.length > 90;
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

const WIDE_KEYS = /image|avatar|poster|url|link|endpoint|email|name$|title$/i;

/** Short fields share a row; long text, links, nested groups and lists take the full width. */
function wide(key: string, schema: JsonSchema) {
  return schema.type === "object" || schema.type === "array" || LONG_TEXT.test(key) || (schema.type === "string" && WIDE_KEYS.test(key));
}

function ObjectField({ schema, value, onChange, path, label, errors }: Props) {
  const current = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const fields = Object.entries(schema.properties ?? {}).map(([key, child]) => (
    <div key={key} className={wide(key, child) ? "sm:col-span-2" : undefined}>
    <SchemaForm
      schema={child}
      value={current[key]}
      path={path ? `${path}.${key}` : key}
      label={!path && key === "items" ? label : humanize(key)}
      errors={errors}
      onChange={(next) => onChange({ ...current, [key]: next })}
    />
    </div>
  ));
  // The root object has no frame; nested objects get a labelled group.
  if (!path || !label) return <div className="grid gap-5 sm:grid-cols-2">{fields}</div>;
  return (
    <fieldset className="grid gap-5 rounded-lg border p-4 sm:grid-cols-2">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      {fields}
    </fieldset>
  );
}

function ArrayField({ schema, value, onChange, path, label, errors }: Props) {
  const items = Array.isArray(value) ? value : [];
  const itemSchema = schema.items ?? { type: "string" as const };
  const simple = itemSchema.type !== "object" && itemSchema.type !== "array";
  const lower = label.toLowerCase();
  const singular = lower.endsWith("ies") ? `${lower.slice(0, -3)}y` : lower.endsWith("sses") ? lower.slice(0, -2) : lower.endsWith("ss") ? lower : lower.replace(/s$/, "");

  const move = (from: number, to: number) => {
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };
  const minItems = schema.minItems ?? 0;

  // The top-level list is the whole page, so it needs no frame; nested lists keep theirs.
  const top = !path.includes(".");
  return (
    <fieldset className={top ? "grid gap-3" : "grid gap-3 rounded-lg border p-4"}>
      <legend className={top ? "mb-1 text-sm font-semibold" : "px-1 text-sm font-semibold"}>
        {label} <span className="font-normal text-muted-foreground">({items.length})</span>
      </legend>
      {errors[path] && (
        <p role="alert" className="text-sm text-destructive">
          {errors[path]}
        </p>
      )}
      {items.map((item, index) => (
        <ArrayItem
          key={index}
          index={index}
          count={items.length}
          singular={singular}
          item={item}
          itemSchema={itemSchema}
          simple={simple}
          path={`${path}.${index}`}
          errors={errors}
          canRemove={items.length > minItems}
          startOpen={simple || items.length <= 3}
          onMove={(to) => move(index, to)}
          onRemove={() => onChange(items.filter((_, i) => i !== index))}
          onChange={(next) => onChange(items.map((existing, i) => (i === index ? next : existing)))}
        />
      ))}
      <Button type="button" variant="outline" className="justify-self-start" onClick={() => onChange([...items, withNextId(blank(itemSchema), items)])}>
        <Plus /> Add {singular}
      </Button>
    </fieldset>
  );
}

const SUMMARY_KEYS = ["title", "name", "label", "quote"];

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
  // A field error inside a collapsed card must not stay hidden.
  const hasError = Object.keys(errors).some((key) => key === path || key.startsWith(`${path}.`));
  const expanded = open || hasError;
  const name = summary(item);
  return (
    <Collapsible open={expanded} onOpenChange={setOpen} className="rounded-md border bg-secondary/40">
      <div className="flex items-center justify-between gap-2 p-2 pl-3">
        {simple ? (
          <span className="text-sm font-medium">
            {humanize(singular)} {index + 1}
          </span>
        ) : (
          <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1 text-left text-sm font-medium hover:text-primary" aria-label={`${expanded ? "Collapse" : "Expand"} ${singular} ${index + 1}`}>
            <ChevronRight className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`} aria-hidden="true" />
            <span className="shrink-0 text-muted-foreground">#{index + 1}</span>
            <span className="truncate">{name || humanize(singular)}</span>
            {hasError && <span className="shrink-0 rounded bg-destructive px-1.5 text-xs text-destructive-foreground">Needs attention</span>}
          </CollapsibleTrigger>
        )}
        <div className="flex shrink-0 gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${singular} ${index + 1} up`} disabled={index === 0} onClick={() => onMove(index - 1)}>
            <ArrowUp />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${singular} ${index + 1} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
            <ArrowDown />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${singular} ${index + 1}`} disabled={!canRemove} onClick={onRemove}>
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
    </Collapsible>
  );
}
