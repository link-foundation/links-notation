{{
  import { DelimitedReferences } from './quotes.js';
  import { decodeReferenceLiteral, hasReferenceLiteralPrefix } from './ReferenceLiteral.js';
}}

{
  let indentationStack = [0];
  let baseIndentation = null;
  // Saved indentation contexts of the enclosing scopes. Every parenthesised
  // group opens a nested context that starts fresh at indentation level zero,
  // so line breaks and indentation mean the same thing at every depth.
  let contextStack = [];
  // How deeply the current context is nested: the enclosing groups and the
  // indentation levels around them. Every level is a level of recursion, so
  // links nested deeper than maxDepth are refused rather than recursed into
  // until the stack overflows.
  let contextDepth = 0;
  const maxDepth = options.maxDepth ?? Infinity;
  // The document as the caller wrote it, comments included.
  const source = options.source ?? input;
  // Lines already found unreadable, keyed by where they start and whether they
  // are inside a parenthesised group. Reading a line depends on nothing else: a
  // group starts a fresh indentation context, and indentation only decides
  // which lines become children, so a line that could not be read once never
  // can be. A line that does not parse as the first child of the line above it
  // is tried again as a sibling at every enclosing indentation level, and
  // without this each of those attempts would read the whole line again.
  let unreadableLines = new Set();

  function resetState() {
    indentationStack = [0];
    baseIndentation = null;
    contextStack = [];
    contextDepth = 0;
    unreadableLines = new Set();
    return true;
  }

  function lineKey(position) {
    return contextStack.length > 0 ? -1 - position : position;
  }

  function enterNestedContext() {
    contextStack.push({ indentationStack, baseIndentation, contextDepth });
    contextDepth = depth() + 1;
    indentationStack = [0];
    baseIndentation = null;
    return true;
  }

  function exitNestedContext() {
    const saved = contextStack.pop();
    if (saved) {
      indentationStack = saved.indentationStack;
      baseIndentation = saved.baseIndentation;
      contextDepth = saved.contextDepth;
    }
    return true;
  }

  // The nesting depth of the line being read: every enclosing group and every
  // indentation level is one level, and the lines of a document are at level 0.
  function depth() {
    return contextDepth + indentationStack.length - 1;
  }

  // Refuses links at the given depth when it is deeper than maxDepth. The error
  // is thrown rather than returned as a failed match, so no alternative is
  // tried in its place, and says where the nesting got too deep.
  function checkDepth(levels, where) {
    if (levels <= maxDepth) {
      return true;
    }
    try {
      error(`nesting depth exceeds the maximum of ${maxDepth}`, where);
    } catch (tooDeep) {
      tooDeep.maxDepth = maxDepth;
      throw tooDeep;
    }
  }

  function isLineStart(at) {
    while (input[at - 1] === ' ' || input[at - 1] === '\t') at--;
    return at === 0 || input[at - 1] === '\r' || input[at - 1] === '\n';
  }

  function checkIndentationTab(at) {
    if (input[at] !== '\t' || !isLineStart(at)) return true;
    let after = at + 1;
    while (input[after] === ' ' || input[after] === '\t') after++;
    if (after < input.length && !/[\r\n]/.test(input[after]) &&
        !(isInsideNestedContext() && input[after] === ')')) {
      error('use spaces for indentation');
    }
    return true;
  }

  function isInsideNestedContext() {
    return contextStack.length > 0;
  }

  function setBaseIndentation(spaces) {
    if (baseIndentation === null) {
      baseIndentation = spaces.length;
    }
  }

  function normalizeIndentation(spaces) {
    if (baseIndentation === null) {
      return spaces.length;
    }
    return Math.max(0, spaces.length - baseIndentation);
  }

  function pushIndentation(spaces) {
    const normalized = normalizeIndentation(spaces);
    indentationStack.push(normalized);
  }

  function popIndentation() {
    if (indentationStack.length > 1) {
      indentationStack.pop();
    }
  }

  function checkIndentation(spaces) {
    const normalized = normalizeIndentation(spaces);
    return normalized >= indentationStack[indentationStack.length - 1];
  }

  function getCurrentIndentation() {
    return indentationStack[indentationStack.length - 1];
  }

  // Delimited references of this document, each read once however many
  // alternatives ask for it (see quotes.js for how a reference is read). They
  // are read in the document as written, as the comment reader reads them, so
  // blanking a comment never changes how far a reference reaches (issue #377).
  const delimitedReferences = new DelimitedReferences(source);

  // Universal procedural parser for N-quote strings (any N >= 1)
  // Parses from the given position in the input string
  // Returns { value, length } or null
  function parseQuotedStringAt(inputStr, startPos, quoteChar) {
    if (startPos >= inputStr.length || inputStr[startPos] !== quoteChar) {
      return null;
    }
    return delimitedReferences.readAt(startPos);
  }

  // Global state for passing parsed values between predicate and action
  let parsedValue = null;
  let parsedLength = 0;
}

document = &{ return resetState(); } skipEmptyLines links:links _ eof { return links; }
  / &{ return resetState(); } _ eof { return []; }

skipEmptyLines = ([ \t]* [\r\n])*

links = fl:firstLine list:line* { popIndentation(); return [fl].concat(list || []); }

firstLine = SET_BASE_INDENTATION l:element { return l; }

line = CHECK_INDENTATION l:element { return l; }

// A line is read once, whether or not indented children follow it: reading it
// again after looking for children doubled the work at every level of nesting.
// Only a line that parsed counts towards the depth, so trailing spaces indented
// past the limit are still read as the whitespace they are.
element = &{ return checkIndentationTab(offset()) && !unreadableLines.has(lineKey(offset())); }
    start:HERE e:anyLink &{ return checkDepth(depth(), start); }
    saved:SAVE_INDENTATION l:(PUSH_INDENTATION @links)? {
    if (l === null) {
      // No child line followed the indentation. Forget what looking for one
      // pushed, so the next line is compared with this line's indentation.
      indentationStack = saved;
      return e;
    }
    return Object.assign({}, e, { children: l });
  }
  // Remember that this line could not be read. The predicate always fails, so
  // the "." is never reached; it only tells Peggy that this alternative cannot
  // succeed without consuming input.
  / &{ unreadableLines.add(lineKey(offset())); return false; } .

referenceOrLink = l:multiLineAnyLink { return l; } / r:reference { return { id: r.value, rawId: r.raw }; }

// A line that starts with a parenthesised group reads that group once and then
// branches on what follows it: the end of the line makes the group the whole
// link, and more values make it the first value of a value link. Neither an
// indented ID nor a single-line link can start with a parenthesis, so nothing
// else is tried for such a line; trying them read the group again, doubling
// the work at every level of nesting.
anyLink = &"(" @groupLink / !"(" @(indentedIdLink / singleLineAnyLink)

groupLink = g:multiLineAnyLink rest:groupLinkRest {
    return rest === null ? g : { values: [g].concat(rest) };
  }

groupLinkRest = eol { return null; }
  / @singleLineValueAndWhitespace* eol

multiLineAnyLink = nestedGroup

singleLineAnyLink = fl:singleLineLink eol { return fl; }
  / vl:singleLineValueLink eol { return vl; }

// A parenthesised group opens a nested context that follows exactly the same
// rules as the root of the document: line breaks separate links and
// indentation nests them, starting fresh at indentation level zero.
nestedGroup = start:HERE "(" &{ return checkDepth(depth() + 1, start); }
    ENTER_NESTED_CONTEXT body:nestedGroupBody {
    exitNestedContext();
    return body;
  }
  // The group was opened but its body did not parse: restore the context it
  // was opened in before failing, just as a parsed group does.
  / "(" &{ exitNestedContext(); return false; }

nestedGroupBody = leading:$(skipEmptyLines) l:links _ close:HERE ")" {
    const head = l[0];
    if (!leading && !isLineStart(close.start.offset) && head.id == null && head.values && head.children?.length) {
      error('put the closing parenthesis on its own line for an indented group', close);
    }
    return { nested: l };
  }
  / _ ")" { return { nested: [] }; }

ENTER_NESTED_CONTEXT = &{ return enterNestedContext(); }

// Where the parser is, to say where nesting got too deep.
HERE = "" { return location(); }

singleLineValueAndWhitespace = __ value:referenceOrLink { return value; }

singleLineValues = list:singleLineValueAndWhitespace+ { return list; }

singleLineLink = __ id:reference __ ":" v:singleLineValues { return { id: id.value, rawId: id.raw, values: v }; }

singleLineValueLink = v:singleLineValues { return { values: v }; }

indentedIdLink = id:reference __ ":" eol { return { id: id.value, rawId: id.raw, values: [] }; }

// A reference is read as its value together with the text it was written as,
// so a parsed link can say whether its ID was bare, quoted or a literal. The
// text is taken from the document as the caller wrote it, which keeps the same
// offsets as the document with its comments blanked out.
reference = value:referenceValue {
    const { start, end } = range();
    return { value: value, raw: source.slice(start, end) };
  }

// Reference can be quoted (with any number of quotes N >= 1) or simple unquoted
// Universal approach: use procedural parsing for all quote types and counts
referenceValue = referenceLiteral / quotedReference / simpleReference

// Versioned literals reserve ~<version>{<UTF-8 hex>} at a reference boundary.
// A malformed reserved token must fail rather than fall back to a bare name.
referenceLiteral = &'~' &{
  return hasReferenceLiteralPrefix(input, offset());
} literal:$('~' [0-9]+ '{' [^} \t\r\n()]* '}') {
  return decodeReferenceLiteral(literal);
}

// A bare colon always separates an ID from its values.
simpleReference = &{ return !hasReferenceLiteralPrefix(input, offset()); }
 chars:$(referenceSymbol+) { return chars; }

// Universal quoted reference - handles any N quotes for all quote types
// Uses procedural parsing with input/offset() for clean, simple logic
quotedReference = doubleQuotedUniversal / singleQuotedUniversal / backtickQuotedUniversal

// Double quotes: peek at input, parse procedurally, consume exact chars
doubleQuotedUniversal = &'"' &{
  const pos = offset();
  const result = parseQuotedStringAt(input, pos, '"');
  if (result) {
    parsedValue = result.value;
    parsedLength = result.length;
    return true;
  }
  return false;
} chars:consumeDouble { return parsedValue; }

// Consume exactly parsedLength characters for double quotes
consumeDouble = c:. cs:consumeDoubleMore* { return [c].concat(cs).join(''); }
consumeDoubleMore = &{ return parsedLength > 1 && (parsedLength--, true); } c:. { return c; }

// Single quotes
singleQuotedUniversal = &"'" &{
  const pos = offset();
  const result = parseQuotedStringAt(input, pos, "'");
  if (result) {
    parsedValue = result.value;
    parsedLength = result.length;
    return true;
  }
  return false;
} chars:consumeSingle { return parsedValue; }

consumeSingle = c:. cs:consumeSingleMore* { return [c].concat(cs).join(''); }
consumeSingleMore = &{ return parsedLength > 1 && (parsedLength--, true); } c:. { return c; }

// Backticks
backtickQuotedUniversal = &'`' &{
  const pos = offset();
  const result = parseQuotedStringAt(input, pos, '`');
  if (result) {
    parsedValue = result.value;
    parsedLength = result.length;
    return true;
  }
  return false;
} chars:consumeBacktick { return parsedValue; }

consumeBacktick = c:. cs:consumeBacktickMore* { return [c].concat(cs).join(''); }
consumeBacktickMore = &{ return parsedLength > 1 && (parsedLength--, true); } c:. { return c; }

SAVE_INDENTATION = "" { return indentationStack.slice(); }

SET_BASE_INDENTATION = spaces:" "* { setBaseIndentation(spaces); }

PUSH_INDENTATION = spaces:" "* &{ return normalizeIndentation(spaces) > getCurrentIndentation(); } { pushIndentation(spaces); }

CHECK_INDENTATION = spaces:" "* &{ return checkIndentation(spaces); }

eol = __ (lineBreaks / eof / nestedGroupEnd)

// A line ends at the first line break, and the blank lines that follow it
// belong to that ending: a line holding nothing but spaces or tabs separates
// links exactly the way an empty line does. Blanking a comment leaves such a
// line behind, so this is also what lets a comment stand on a line of its own.
lineBreaks = [\r\n]+ ([ \t]+ [\r\n]+)*

// Inside a parenthesised group the closing parenthesis terminates a line the
// same way the end of the input does at the root.
nestedGroupEnd = &{ return isInsideNestedContext(); } &")"

eof = !.

__ = [ \t]*

_ = whiteSpaceSymbol*

whiteSpaceSymbol = [ \t\n\r]

referenceSymbol = [^ \t\n\r(:)]
