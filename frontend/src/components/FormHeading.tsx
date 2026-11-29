type FormHeadingProps = {
  eyebrow: string;
  heading: string;
  description: string;
};

export default function FormHeading({ eyebrow, heading, description }: FormHeadingProps) {
  return (
    <div className="form-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{heading}</h1>
      <p>{description}</p>
    </div>
  );
}
