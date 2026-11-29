import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import type { OllamaModel } from "@/types";
import { supports, type Capability } from "@/lib/models";

interface ModelSelectProps {
  id?: string;
  models: OllamaModel[];
  capability: Capability;
  value: string;
  onChange: (model: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ModelSelect({
  id,
  models,
  capability,
  value,
  onChange,
  disabled,
  placeholder = "Select a model...",
}: ModelSelectProps) {
  const options = models.filter((m) => supports(m, capability));

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((m) => (
          <SelectItem key={m.name} value={m.name}>
            {m.name}
            {m.parameter_size && (
              <span className="text-muted-foreground">{m.parameter_size}</span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
