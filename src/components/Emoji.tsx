type EmojiProps = {
  symbol: string;
};

/**
 * An emoji or symbol that only decorates the words beside it, hidden from
 * screen readers so a button reads "Back up visits", not "floppy disk Back
 * up visits"
 */
export const Emoji = ({ symbol }: EmojiProps): React.JSX.Element => <span aria-hidden="true">{symbol}</span>;
