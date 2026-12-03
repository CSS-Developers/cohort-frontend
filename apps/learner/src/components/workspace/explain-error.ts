/**
 * Plain-English explanation shown below the raw traceback (§3.2).
 * Kind and specific, never shaming (§17.3 #4).
 */
const rules: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/Time limit exceeded/i, () => "Your code took too long. Look for a loop whose condition never becomes false."],
  [/IndentationError/, () => "Python found a line that isn't indented the way it expects. Lines inside an if, for or def need 4 more spaces than the line above."],
  [/SyntaxError: '\(' was never closed|was never closed/, () => "A bracket was opened but never closed. Count your ( [ and { against ) ] and }."],
  [/SyntaxError/, () => "Python couldn't read this line. Check for a missing colon at the end of if/for/def lines, or a missing quote or bracket."],
  [/NameError: name '(\w+)' is not defined/, (m) => `Python doesn't know "${m[1]}" yet. Check the spelling, or create the variable before you use it.`],
  [/TypeError: can only concatenate str/, () => "You tried to join text and a number with +. Convert the number first with str(), or use an f-string."],
  [/TypeError/, () => "A value was used in a way its type doesn't allow, like adding text to a number or calling something that isn't a function."],
  [/IndexError/, () => "You asked for a list position that doesn't exist. Remember the first item is [0] and the last is [len(x) - 1]."],
  [/KeyError: (.+)/, (m) => `The dictionary has no key ${m[1]}. Use .get(key, default) if the key might be missing.`],
  [/ZeroDivisionError/, () => "Your code divided by zero. Check the value before dividing."],
  [/ValueError: invalid literal for int\(\)/, () => "int() was given text that isn't a whole number. Strip spaces, or check the input first."],
  [/AttributeError: '(\w+)' object has no attribute '(\w+)'/, (m) => `A ${m[1]} doesn't have "${m[2]}". Check the spelling, or that the value is the type you expect.`],
  [/ReferenceError: (\w+) is not defined/, (m) => `JavaScript doesn't know "${m[1]}". Check the spelling, or declare it with const or let first.`],
  [/no such column: (\w+)/i, (m) => `The table has no column called "${m[1]}". Check the column names in the task.`],
  [/no such table: (\w+)/i, (m) => `There's no table called "${m[1]}". Check the table name in the task.`],
  [/near "(.+)": syntax error/i, (m) => `SQL couldn't understand the query near "${m[1]}". Check commas, quotes and keyword order (SELECT, FROM, WHERE, ORDER BY).`],
];

export function explainError(stderr: string | undefined): string | null {
  if (!stderr) return null;
  for (const [re, fn] of rules) {
    const m = stderr.match(re);
    if (m) return fn(m);
  }
  return null;
}
