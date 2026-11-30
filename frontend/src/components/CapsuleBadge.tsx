import type { Capsule, MockCapsule } from "../types/memora";
import { useMemora } from "../state/MemoraContext";

export default function CapsuleBadge({
  capsule,
}: {
  capsule: Pick<Capsule | MockCapsule, "status">;
}) {
  const { statusText } = useMemora();

  return (
    <span className={`badge ${capsule.status.toLowerCase()}`}>
      <span className="status-dot" />
      {statusText(capsule.status)}
    </span>
  );
}
