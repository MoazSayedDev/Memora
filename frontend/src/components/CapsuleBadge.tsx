import type { Capsule } from "../types/memora";
import { useMemora } from "../state/MemoraContext";

export default function CapsuleBadge({ capsule }: { capsule: Capsule }) {
  const { statusText } = useMemora();

  return (
    <span className={`badge ${capsule.status.toLowerCase()}`}>
      <span className="status-dot" />
      {statusText(capsule.status)}
    </span>
  );
}
