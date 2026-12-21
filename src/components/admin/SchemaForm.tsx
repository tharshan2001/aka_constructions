"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { JsonSchema } from "@/lib/admin-api";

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

function TextField({ schema, value, onChange, path, label, errors, quietLabel }: Props) {
  const id = useId();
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

function ObjectField({ schema, value, onChange, path, label, errors }: Props) {
  const current = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const fields = Object.entries(schema.properties ?? {}).map(([key, child]) => (
    <SchemaForm
      key={key}
      schema={child}
      value={current[key]}
      path={path ? `${path}.${key}` : key}
      label={!path && key === "items" ? label : humanize(key)}
      errors={errors}
      onChange={(next) => onChange({ ...current, [key]: next })}
    />
  ));
  // The root object has no frame; nested objects get a labelled group.
  if (!path || !label) return <div className="grid gap-5">{fields}</div>;
  return (
    <fieldset className="grid gap-4 rounded-lg border p-4">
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

  return (
    <fieldset className="grid gap-3 rounded-lg border p-4">
      <legend className="px-1 text-sm font-semibold">
        {label} <span className="font-normal text-muted-foreground">({items.length})</span>
      </legend>
      {errors[path] && (
        <p role="alert" className="text-sm text-destructive">
          {errors[path]}
        </p>
      )}
      {items.map((item, index) => (
        <div key={index} className="grid gap-3 rounded-md bg-secondary/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {humanize(singular)} {index + 1}
            </span>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="icon" aria-label={`Move ${singular} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, index - 1)}>
                <ArrowUp />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`Move ${singular} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${singular} ${index + 1}`}
                disabled={items.length <= minItems}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
          <SchemaForm
            schema={itemSchema}
            value={item}
            path={`${path}.${index}`}
            label={simple ? `${humanize(singular)} ${index + 1}` : ""}
            quietLabel={simple}
            errors={errors}
            onChange={(next) => onChange(items.map((existing, i) => (i === index ? next : existing)))}
          />
        </div>
      ))}
      <Button type="button" variant="outline" className="justify-self-start" onClick={() => onChange([...items, withNextId(blank(itemSchema), items)])}>
        <Plus /> Add {singular}
      </Button>
    </fieldset>
  );
}
