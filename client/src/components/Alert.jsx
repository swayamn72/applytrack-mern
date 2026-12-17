export default function Alert({ children, onRetry }) {
  if (!children) return null;
  return (
    <div className="alert" role="alert">
      <span>{children}</span>
      {onRetry && <button type="button" className="btn btn-small" onClick={onRetry}>Retry</button>}
    </div>
  );
}
