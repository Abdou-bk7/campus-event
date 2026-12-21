export default function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      <span>{typeof error === 'string' ? error : error.message}</span>
      {onRetry && <button className="btn btn-sm" onClick={onRetry}>Réessayer</button>}
    </div>
  );
}
