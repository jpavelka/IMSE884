interface Props {
  /** Text before the link. */
  lead: string;
  /** Text that becomes the link. */
  linkText: string;
  href?: string;
}

export function InteractiveNote({ lead, linkText, href }: Props) {
  return (
    <p>
      <em>{lead} {href ? <a href={href}>{linkText}</a> : linkText}.</em>
    </p>
  );
}
