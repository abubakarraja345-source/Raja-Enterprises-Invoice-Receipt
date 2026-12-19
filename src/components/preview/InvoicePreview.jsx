import { useEffect, useRef, useState } from 'react';
import InvoiceDocument from '../templates/InvoiceDocument.jsx';
import { INVOICE_TEMPLATES } from '../../constants/defaults.js';

// 210mm in CSS pixels at 96dpi ≈ 793.7px
const A4_WIDTH_PX = 793.7;
const A4_HEIGHT_PX = 1122.5;

export default function InvoicePreview({
  invoice,
  settings,
  onTemplateChange,
  compact = false,
}) {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const [scale, setScale] = useState(0.62);
  const [scaledHeight, setScaledHeight] = useState(A4_HEIGHT_PX * 0.62);

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const availableWidth = containerRef.current.clientWidth - (compact ? 16 : 32);
      const nextScale = Math.min(1, Math.max(0.32, availableWidth / A4_WIDTH_PX));
      setScale(nextScale);
      const rawHeight = contentRef.current?.scrollHeight || A4_HEIGHT_PX;
      setScaledHeight(rawHeight * nextScale);
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    if (containerRef.current) observer.observe(containerRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [compact, invoice?.items?.length, invoice?.template, invoice?.notes]);

  return (
    <div className="flex flex-col h-full">
      {onTemplateChange && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#E2E6E3]">
          <span className="text-xs font-medium text-[#5C6360]">Template</span>
          <div className="flex items-center gap-1 p-1 bg-[#ECEFEA] rounded-lg">
            {INVOICE_TEMPLATES.map((tpl) => {
              const active = (invoice.template || 'classic') === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onTemplateChange(tpl.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#183C30] shadow-sm'
                      : 'text-[#525A56] hover:text-[#222222]'
                  }`}
                >
                  {tpl.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden re-scroll bg-[#EAECE9] rounded-lg p-3 sm:p-4 flex justify-center items-start print-reset-container"
      >
        <div
          style={{
            width: `${A4_WIDTH_PX * scale}px`,
            height: `${scaledHeight}px`,
          }}
          className="relative shrink-0 print-reset-box"
        >
          <div
            ref={contentRef}
            style={{
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              width: `${A4_WIDTH_PX}px`,
            }}
            className="print-scale-reset"
          >
            <InvoiceDocument invoice={invoice} settings={settings} />
          </div>
        </div>
      </div>
    </div>
  );
}
