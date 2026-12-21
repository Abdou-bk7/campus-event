export default function Loader({ text = 'Chargement…' }) {
  return (
    <div className="state state-loading" role="status">
      <span className="spinner" aria-hidden="true" /> {text}
    </div>
  );
}
