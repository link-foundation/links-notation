import {
  escapeReference,
  referenceQuote,
  unescapeReference,
} from './references.js';

export class Link {
  /**
   * The ID exactly as the parsed document wrote it, kept out of the link's own
   * enumerable properties so that comparing or serializing links is unchanged.
   */
  #rawId = null;

  /**
   * Create a new Link
   * @param {string|null} id - Optional identifier for the link
   * @param {Link[]|null} values - Optional array of nested links
   * @throws {TypeError} If values is not an array or null
   */
  constructor(id = null, values = null) {
    this.id = id;

    // Validate that values is an array if provided
    if (values !== null && values !== undefined) {
      if (!Array.isArray(values)) {
        throw new TypeError('values must be an array or null');
      }
      this.values = values;
    } else {
      this.values = [];
    }
  }

  /**
   * The ID exactly as the parsed document wrote it: `'1'` for a quoted `1`,
   * `1` for a bare one, `~1{31}` for a versioned literal. Null for a link
   * without an ID, a link built in code, a link made by combining the lines of
   * an indented document, and every link read by a parser created with
   * `syntax: false`. It takes no part in `equals()` or `format()`.
   * @type {string|null}
   */
  get rawId() {
    return this.#rawId;
  }

  set rawId(raw) {
    if (raw !== null && raw !== undefined && typeof raw !== 'string') {
      throw new TypeError('rawId must be a string or null');
    }
    this.#rawId = raw ?? null;
  }

  /**
   * The delimiter the ID was written between: `'`, `"` or `` ` `` when it was
   * quoted, and null when it was bare, a versioned literal, or not read from a
   * document (see {@link Link#rawId}). `1` and `'1'` stay equal links; this
   * only says how each was written.
   * @type {string|null}
   */
  get quote() {
    return referenceQuote(this.#rawId);
  }

  /**
   * Convert link to string representation
   * @returns {string} String representation of the link
   */
  toString() {
    return this.format(false);
  }

  /**
   * Get formatted string of all values
   * @returns {string} Space-separated string of values
   */
  getValuesString() {
    return !this.values || this.values.length === 0
      ? ''
      : this.values.map((v) => Link.getValueString(v)).join(' ');
  }

  /**
   * Simplify the link structure by unwrapping single-value containers
   * @returns {Link} Simplified link
   */
  simplify() {
    if (!this.values || this.values.length === 0) {
      return this;
    } else if (this.values.length === 1) {
      return this.values[0];
    } else {
      const newValues = this.values.map((v) => {
        // Check if value has simplify method (defensive programming)
        return v && typeof v.simplify === 'function' ? v.simplify() : v;
      });
      return new Link(this.id, newValues);
    }
  }

  /**
   * Combine this link with another link
   * @param {Link} other - The link to combine with
   * @returns {Link} Combined link
   */
  combine(other) {
    return new Link(null, [this, other]);
  }

  /**
   * Get string representation of a value
   * @param {Link} value - The value to stringify
   * @returns {string} String representation
   */
  static getValueString(value) {
    // Defensive check for method existence
    return value && typeof value.toLinkOrIdString === 'function'
      ? value.toLinkOrIdString()
      : String(value);
  }

  /**
   * Escape a reference string by adding quotes if necessary
   * @param {string} reference - The reference to escape
   * @param {{minimal?: boolean}} options - Allow plain-text document lines
   * @returns {string} Escaped reference
   */
  static escapeReference(reference, options = {}) {
    return escapeReference(reference, options);
  }

  /** Decode an escaped reference, rather than an already parsed Link ID. */
  static unescapeReference(reference) {
    return unescapeReference(reference);
  }

  /**
   * Convert to string using either just ID or full format
   * @returns {string} String representation
   */
  toLinkOrIdString() {
    if (!this.values || this.values.length === 0) {
      return this.id === null ? '' : Link.escapeReference(this.id);
    }
    return this.toString();
  }

  /**
   * Check equality with another Link
   * @param {*} other - Object to compare with
   * @returns {boolean} True if links are equal
   */
  equals(other) {
    if (!(other instanceof Link)) return false;
    if (this.id !== other.id) return false;

    // Handle null/undefined values arrays
    const thisValues = this.values || [];
    const otherValues = other.values || [];

    if (thisValues.length !== otherValues.length) return false;

    for (let i = 0; i < thisValues.length; i++) {
      // Defensive check for equals method
      if (thisValues[i] && typeof thisValues[i].equals === 'function') {
        if (!thisValues[i].equals(otherValues[i])) {
          return false;
        }
      } else {
        // Fallback to reference equality
        if (thisValues[i] !== otherValues[i]) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Format the link as a string
   * @param {boolean|FormatOptions} lessParentheses - If true, omit parentheses where safe; or a FormatOptions object
   * @param {boolean} isCompoundValue - If true, this is a value in a compound link
   * @returns {string} Formatted string
   */
  format(lessParentheses = false, isCompoundValue = false) {
    // Support FormatOptions/FormatConfig as first parameter
    // Check if it's an object with formatting properties (FormatOptions or FormatConfig)
    if (
      lessParentheses &&
      typeof lessParentheses === 'object' &&
      (lessParentheses.constructor.name === 'FormatOptions' ||
        lessParentheses.constructor.name === 'FormatConfig')
    ) {
      const link = lessParentheses.duplet ? toDuplet(this) : this;
      return link._formatWithOptions(lessParentheses, isCompoundValue);
    }

    // Original implementation for backward compatibility
    // Empty link
    if (this.id === null && (!this.values || this.values.length === 0)) {
      return '()';
    }

    // Link with only ID, no values
    if (!this.values || this.values.length === 0) {
      const escapedId = Link.escapeReference(this.id);
      // When used as a value in a compound link (created from combining links), wrap in parentheses
      if (isCompoundValue) {
        return `(${escapedId})`;
      }
      return lessParentheses && !this.needsParentheses(this.id)
        ? escapedId
        : `(${escapedId})`;
    }

    // Format values recursively
    const valuesStr = this.values.map((v) => this.formatValue(v)).join(' ');

    // Link with values only (null id)
    if (this.id === null) {
      // For lessParentheses mode with simple values, don't wrap the whole thing
      if (lessParentheses && !this._hasLoneNestedValue()) {
        // Check if all values are simple (no nested values)
        const allSimple = this.values.every(
          (v) => !v.values || v.values.length === 0
        );
        if (allSimple) {
          // Format each value without extra wrapping
          const simpleValuesStr = this.values
            .map((v) => Link.escapeReference(v.id))
            .join(' ');
          return simpleValuesStr;
        }
        // For mixed or complex values in lessParentheses mode, still avoid outer wrapper
        // but keep the inner formatting
        return valuesStr;
      }
      // For normal mode, wrap in parentheses
      return `(${valuesStr})`;
    }

    // Link with ID and values
    const idStr = Link.escapeReference(this.id);
    const withColon = `${idStr}: ${valuesStr}`;
    return lessParentheses && !this.needsParentheses(this.id)
      ? withColon
      : `(${withColon})`;
  }

  /**
   * Format a value within this link
   * @param {Link} value - The value to format
   * @returns {string} Formatted value string
   */
  formatValue(value) {
    if (!value || !value.format) {
      return Link.escapeReference((value && value.id) || '');
    }

    // Check if we're in a compound link that was created from path combinations
    // This is indicated by having a parent context passed through
    const isCompoundFromPaths = this._isFromPathCombination === true;

    // For compound links from paths, format values with parentheses
    if (isCompoundFromPaths) {
      return value.format(false, true);
    }

    // Simple link with just an ID - don't wrap in parentheses when used as a value
    if (!value.values || value.values.length === 0) {
      return Link.escapeReference(value.id);
    }

    // Complex value with its own structure - format it normally with parentheses
    return value.format(false, false);
  }

  /**
   * Check if a string needs to be wrapped in parentheses
   * @param {string} str - The string to check
   * @returns {boolean} True if parentheses are needed
   */
  needsParentheses(str) {
    return (
      str &&
      (str.includes(' ') ||
        str.includes(':') ||
        str.includes('(') ||
        str.includes(')'))
    );
  }

  /**
   * Whether this link holds exactly one link that has values. The parentheses
   * of an anonymous link are what nest such a value: `((b c))` without them is
   * `(b c)`, a different link, so lessParentheses has to keep them.
   * @returns {boolean} True if the only value has values of its own
   */
  _hasLoneNestedValue() {
    return this.values.length === 1 && this.values[0].values?.length > 0;
  }

  /**
   * Format the link using a FormatOptions object
   * @param {FormatOptions} options - FormatOptions object with formatting options
   * @param {boolean} isCompoundValue - If true, this is a value in a compound link
   * @returns {string} Formatted string
   */
  _formatWithOptions(options, isCompoundValue = false) {
    // Empty link
    if (this.id === null && (!this.values || this.values.length === 0)) {
      return '()';
    }

    // Link with only ID, no values
    if (!this.values || this.values.length === 0) {
      const escapedId = Link.escapeReference(this.id);
      if (isCompoundValue) {
        return `(${escapedId})`;
      }
      return options.lessParentheses && !this.needsParentheses(this.id)
        ? escapedId
        : `(${escapedId})`;
    }

    // Check if we should use indented format
    let shouldIndent = false;
    if (options.shouldIndentByRefCount(this.values.length)) {
      shouldIndent = true;
    } else {
      // Try inline format first
      const valuesStr = this.values.map((v) => this.formatValue(v)).join(' ');
      let testLine;
      if (this.id !== null) {
        const idStr = Link.escapeReference(this.id);
        testLine = options.lessParentheses
          ? `${idStr}: ${valuesStr}`
          : `(${idStr}: ${valuesStr})`;
      } else {
        testLine =
          options.lessParentheses && !this._hasLoneNestedValue()
            ? valuesStr
            : `(${valuesStr})`;
      }

      if (options.shouldIndentByLength(testLine)) {
        shouldIndent = true;
      }
    }

    // Format with indentation if needed
    if (shouldIndent && options.preferInline === false) {
      return this._formatIndented(options);
    }

    // Standard inline formatting
    const valuesStr = this.values.map((v) => this.formatValue(v)).join(' ');

    // Link with values only (null id)
    if (this.id === null) {
      if (options.lessParentheses && !this._hasLoneNestedValue()) {
        const allSimple = this.values.every(
          (v) => !v.values || v.values.length === 0
        );
        if (allSimple) {
          return this.values.map((v) => Link.escapeReference(v.id)).join(' ');
        }
        return valuesStr;
      }
      return `(${valuesStr})`;
    }

    // Link with ID and values
    const idStr = Link.escapeReference(this.id);
    const withColon = `${idStr}: ${valuesStr}`;
    return options.lessParentheses && !this.needsParentheses(this.id)
      ? withColon
      : `(${withColon})`;
  }

  /**
   * Format the link with indentation
   * @param {FormatOptions} options - FormatOptions object with formatting options
   * @returns {string} Indented formatted string
   */
  _formatIndented(options) {
    if (this.id === null) {
      // A headless list reads as separate links. Keep the inline container.
      return this.format(options.lessParentheses);
    }

    // Link with ID - format as id:\n  value1\n  value2
    const idStr = Link.escapeReference(this.id);
    const lines = [`${idStr}:`];
    for (const v of this.values) {
      lines.push(options.indentString + this.formatValue(v));
    }
    return lines.join('\n');
  }
}

function toDuplet(link, ancestors = new Set()) {
  if (ancestors.has(link)) {
    throw new TypeError(
      'Expected a Link tree. Write graph edges as references.'
    );
  }
  if (!link.values?.length) return link;
  ancestors.add(link);
  const values = link.values.map((value) => toDuplet(value, ancestors));
  ancestors.delete(link);

  if (values.length > 2) {
    let right = values[values.length - 1];
    for (let index = values.length - 2; index > 0; index--) {
      right = new Link(null, [values[index], right]);
    }
    values.splice(1, values.length - 1, right);
  }
  const result = new Link(link.id, values);
  result._isFromPathCombination = link._isFromPathCombination;
  return result;
}

/**
 * Group consecutive links with the same ID
 * @param {Link[]} links - List of links to group
 * @returns {Link[]} New list with consecutive links grouped
 */
function _groupConsecutiveLinks(links) {
  if (!links || links.length === 0) {
    return links;
  }

  const grouped = [];
  let i = 0;

  while (i < links.length) {
    const current = links[i];

    // Look ahead for consecutive links with same ID
    if (current.id !== null && current.values && current.values.length > 0) {
      // Collect all values with same ID
      const sameIdValues = [...current.values];
      let j = i + 1;

      while (j < links.length) {
        const nextLink = links[j];
        if (
          nextLink.id === current.id &&
          nextLink.values &&
          nextLink.values.length > 0
        ) {
          sameIdValues.push(...nextLink.values);
          j++;
        } else {
          break;
        }
      }

      // If we found consecutive links, create grouped link
      if (j > i + 1) {
        const groupedLink = new Link(current.id, sameIdValues);
        grouped.push(groupedLink);
        i = j;
        continue;
      }
    }

    grouped.push(current);
    i++;
  }

  return grouped;
}

export function formatLinks(links, lessParentheses = false) {
  if (!links || links.length === 0) return '';

  // Support FormatOptions/FormatConfig as parameter
  if (
    lessParentheses &&
    typeof lessParentheses === 'object' &&
    (lessParentheses.constructor.name === 'FormatOptions' ||
      lessParentheses.constructor.name === 'FormatConfig')
  ) {
    const options = lessParentheses;
    // Apply consecutive link grouping if enabled
    let linksToFormat = links;
    if (options.groupConsecutive) {
      linksToFormat = _groupConsecutiveLinks(links);
    }
    return linksToFormat.map((link) => link.format(options)).join('\n');
  }

  // Backward compatibility with boolean parameter
  return links.map((link) => link.format(lessParentheses)).join('\n');
}
