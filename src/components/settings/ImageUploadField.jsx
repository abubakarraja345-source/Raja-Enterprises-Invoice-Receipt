import { safeImage } from '../../utils/images.js';
import { useRef } from 'react';
import { Upload, Trash2 } from 'lucide-react';

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

export default function ImageUploadField({
  label,
  helperText,
  value,
  fallbackSrc,
  onChange,
  onError,
  previewClass = 'w-16 h-16',
}) {
  const inputRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      onError?.('Please choose a PNG, JPG, WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.('Image must be smaller than 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        safeImage(reader.result)
          .then(onChange)
          .catch((err) => onError?.(err.message));
      }
    };
    reader.onerror = () => {
      onError?.('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
      <div
        className={`${previewClass} rounded-lg border border-[#D5DBD7] bg-[#F7F8F7] flex items-center justify-center overflow-hidden shrink-0`}
      >
        {value || fallbackSrc ? (
          <img
            src={value || fallbackSrc}
            alt={label}
            className="w-full h-full object-contain p-1"
          />
        ) : (
          <span className="text-[11px] text-[#7D8581] text-center px-1">None</span>
        )}
      </div>

      <div className="min-w-0 space-y-2">
        <div>
          <div className="text-sm font-medium text-[#222222]">{label}</div>
          {helperText && <p className="text-xs text-[#666E6A] mt-0.5">{helperText}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFile}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#183C30] bg-[#EEF3F1] border border-[#C6D5CE] rounded-lg hover:bg-[#E1EAE6] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{value ? 'Replace' : 'Upload'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#9A251B] bg-white border border-[#E7C4C0] rounded-lg hover:bg-[#FDF2F2] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
