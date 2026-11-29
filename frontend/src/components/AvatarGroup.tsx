export default function AvatarGroup({ members }: { members: string[] }) {
  return (
    <div className="avatars">
      {members.slice(0, 3).map((member, index) => (
        <span key={index} className={`avatar avatar-${index}`} aria-label={member}>
          {member}
        </span>
      ))}
      {members.length > 3 && <span className="avatar">+{members.length - 3}</span>}
    </div>
  );
}
