export function ToolbarButton(props: { icon: string; title: string; onClick: () => void }) {
  return (
    <button
      onClick={props.onClick}
      className="p-1.5 rounded hover:bg-hover-light dark:hover:bg-hover-dark text-theme-muted"
      title={props.title}
    >
      <span className="material-icons-round text-sm">{props.icon}</span>
    </button>
  );
}
