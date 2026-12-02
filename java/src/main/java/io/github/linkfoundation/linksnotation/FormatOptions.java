package io.github.linkfoundation.linksnotation;

/** Options for formatting links. Duplet formatting right-nests value lists longer than two. */
public record FormatOptions(boolean lessParentheses, boolean duplet) {

  /** Create options with full parentheses and unmodified arity. */
  public FormatOptions() {
    this(false, false);
  }
}
