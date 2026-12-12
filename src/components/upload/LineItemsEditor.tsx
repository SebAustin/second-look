"use client";

import { emptyDraft, type LineItemDraft } from "./line-item-drafts";
import styles from "./upload.module.css";

type Props = Readonly<{
  drafts: readonly LineItemDraft[];
  onChange: (drafts: LineItemDraft[]) => void;
}>;

const FIELDS = [
  { key: "serviceDate", label: "Date", placeholder: "YYYY-MM-DD", width: "8.5rem" },
  { key: "code", label: "Code", placeholder: "99284", width: "5.5rem" },
  { key: "modifiers", label: "Modifiers", placeholder: "LT", width: "5rem" },
  { key: "label", label: "Service", placeholder: "blood test", width: "12rem" },
  { key: "units", label: "Units", placeholder: "1", width: "4rem" },
  { key: "amount", label: "Amount ($)", placeholder: "0.00", width: "6.5rem" },
] as const;

export function LineItemsEditor({ drafts, onChange }: Props) {
  const update = (id: string, key: keyof LineItemDraft, value: string) =>
    onChange(drafts.map((draft) => (draft.id === id ? { ...draft, [key]: value } : draft)));
  const remove = (id: string) => onChange(drafts.filter((draft) => draft.id !== id));
  const add = () => onChange([...drafts, emptyDraft(`line-added-${Date.now()}`)]);

  return (
    <div className={styles.editorScroll}>
      <table className={styles.editor}>
        <caption className={styles.srOnly}>Line Items read from your Bill. Correct anything that was misread.</caption>
        <thead>
          <tr>
            {FIELDS.map((field) => (
              <th key={field.key} scope="col">
                {field.label}
              </th>
            ))}
            <th scope="col">
              <span className={styles.srOnly}>Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {drafts.map((draft, row) => (
            <tr key={draft.id}>
              {FIELDS.map((field) => (
                <td key={field.key}>
                  <input
                    className={styles.cell}
                    style={{ width: field.width }}
                    value={draft[field.key]}
                    placeholder={field.placeholder}
                    aria-label={`${field.label}, line ${row + 1}`}
                    onChange={(event) => update(draft.id, field.key, event.target.value)}
                  />
                </td>
              ))}
              <td>
                <button type="button" className={styles.remove} onClick={() => remove(draft.id)} aria-label={`Remove line ${row + 1}`}>
                  ×
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className={styles.linkButton} onClick={add}>
        + Add a line
      </button>
    </div>
  );
}
