import { useEffect, useState } from 'react';
import Modal from './ui/Modal';
import { SWATCHES } from '../lib/constants';
import { btn, cx, input } from '../lib/ui';

export default function CategoryDialog({ open, mode, category, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(SWATCHES[0]);

  useEffect(() => {
    if (!open) return;
    setName(category?.name || '');
    setColor(category?.color || SWATCHES[0]);
  }, [open, category]);

  const submit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit({ name: trimmed, color });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'edit' ? 'Rename category' : 'New category'}
      description={
        mode === 'edit'
          ? 'This updates the label everywhere it is used.'
          : 'Give it a short name and a muted tag colour.'
      }
      width="max-w-sm"
    >
      <form id="category-form" onSubmit={submit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-muted" htmlFor="cat-name">
            Name
          </label>
          <input
            id="cat-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Pet care"
            autoFocus
            className={input}
            maxLength={32}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-[12px] font-medium text-muted">Tag colour</span>
          <div className="flex flex-wrap gap-1.5">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Colour ${swatch}`}
                className={cx(
                  'h-6 w-6 rounded-full transition-transform duration-150',
                  color === swatch
                    ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface'
                    : 'hover:scale-110',
                )}
                style={{ background: swatch }}
              />
            ))}
          </div>
        </div>
      </form>

      <div className="-mx-5 -mb-4 mt-5 flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onClose} className={cx(btn.base, btn.outline)}>
          Cancel
        </button>
        <button type="submit" form="category-form" className={cx(btn.base, btn.primary)}>
          {mode === 'edit' ? 'Save' : 'Create category'}
        </button>
      </div>
    </Modal>
  );
}