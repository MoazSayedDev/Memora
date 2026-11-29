import { demoDate } from "../data/capsules";
import { useMemora } from "../state/MemoraContext";

type FormFieldProps = {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
};

export default function FormField({
  label,
  name,
  type = "text",
  placeholder = "",
  required = false,
  defaultValue,
}: FormFieldProps) {
  const { t, errors } = useMemora();

  return (
    <label className="field">
      <span>
        {label}
        {!required && <span className="optional"> · {t("optional", "اختياري")}</span>}
      </span>
      <input
        name={name}
        type={type}
        required={required}
        min={type === "date" ? demoDate(name === "closeDate" ? 0 : 1) : undefined}
        placeholder={placeholder}
        defaultValue={defaultValue}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
      />
      {errors[name] && (
        <span id={`${name}-error`} className="error">
          {errors[name]}
        </span>
      )}
    </label>
  );
}
