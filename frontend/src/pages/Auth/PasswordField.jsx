import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordField({
  id,
  value,
  onChange,
  ...inputProps
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-password-field">
      <input
        {...inputProps}
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        className="auth-password-toggle"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <EyeOff aria-hidden="true" focusable="false" />
        ) : (
          <Eye aria-hidden="true" focusable="false" />
        )}
      </button>
    </div>
  );
}
