type AlertProps = {
  tone?: 'error' | 'info' | 'success';
  children: React.ReactNode;
};

const tones = {
  error: 'border-rose-200 bg-rose-50 text-rose-900',
  info: 'border-leaf-100 bg-leaf-50 text-leaf-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};

export function Alert({ tone = 'info', children }: AlertProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${tones[tone]}`}
    >
      {children}
    </div>
  );
}
