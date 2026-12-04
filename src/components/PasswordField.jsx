import { useId, useState } from "react";
import "./PasswordField.css";

export default function PasswordField({
    label,
    value,
    onChange,
    autoComplete,
    minLength,
    required,
    disabled,
    name = "password"
}) {
    const inputId = useId();
    const [visible, setVisible] = useState(false);

    return (
        <div className="password-field">
            <label htmlFor={inputId}>{label}</label>
            <div className="password-field-controls">
                <input
                    id={inputId}
                    name={name}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={onChange}
                    autoComplete={autoComplete}
                    minLength={minLength}
                    required={required}
                    disabled={disabled}
                    autoCapitalize="none"
                    spellCheck={false}
                />
                <button
                    className="password-field-toggle"
                    type="button"
                    aria-controls={inputId}
                    aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
                    onClick={() => setVisible((current) => !current)}
                    disabled={disabled}
                >
                    {visible ? "Hide" : "Show"}
                </button>
            </div>
        </div>
    );
}
