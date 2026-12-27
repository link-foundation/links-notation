# Парсер Links Notation для C&#35;

Реализация парсера Links Notation для C&#35; с использованием генератора
парсеров Pegasus и Platform.Collections.

Начинайте с безымянных связей. В каждой строке три ссылки по порядку.

```lino
defaults timeout-ms 60000
defaults json true
```

После разбора это две связи без ID. При разрешении обе первые ссылки
ведут к одному узлу `defaults`. Внешним именам не нужны определения.
Единицы времени задаёт приложение. Отступ не меняет область видимости.
Двоеточие с телом определяет ID во всём графе, а `name:` без значений
остаётся ссылкой. Давайте имя только для конкретного использования,
например общей политике двух профилей. См. [руководство](../docs/checking-documents.md).

## Установка

### Менеджер пакетов

```text
Install-Package links-notation
```

### .NET CLI

```bash
dotnet add package links-notation
```

### PackageReference

```xml
<PackageReference Include="links-notation" Version="0.31.2" />
```

## Сборка из исходного кода

Клонируйте репозиторий и соберите проект:

```bash
git clone https://github.com/link-foundation/links-notation.git
cd links-notation/csharp
dotnet build Link.Foundation.Links.Notation.sln
```

## Тестирование

Запуск тестов:

```bash
dotnet test
```

## Использование

### Базовый парсинг

```csharp
using Link.Foundation.Links.Notation;

// Создаем парсер
var parser = new Parser();

// Парсим строку в формате Links Notation
string input = @"папа (любитМаму: любит маму)
сын любитМаму
дочь любитМаму
все (любят маму)";

var links = parser.Parse(input);

// Обращение к распарсенным связям
foreach (var link in links)
{
    Console.WriteLine(link.ToString());
}
```

### Преобразование обратно в строку

```csharp
using Link.Foundation.Links.Notation;

// Форматирование связей обратно в строку
string formatted = links.Format();
Console.WriteLine(formatted);
```

### Работа со связями

```csharp
// Создание связи программно
var link = new Link<string>("идентификатор", new[] { "значение1", "значение2" });

// Доступ к свойствам связи
Console.WriteLine($"ID: {link.Id}");
foreach (var value in link.Values)
{
    Console.WriteLine($"Значение: {value}");
}
```

### Расширенное использование с универсальными типами

```csharp
// Использование числовых адресов связей
var parser = new Parser<ulong>();
var numericLinks = parser.Parse("(1: 2 3)");

// Работа с пользовательскими типами адресов
var customParser = new Parser<Guid>();
```

### Потоковый разбор

`StreamParser` принимает произвольные порции и вызывает событие `LinkParsed`
только для завершённых связей верхнего уровня. Отключите накопление для
обработки событий с ограниченной памятью.

```csharp
var stream = new StreamParser { Collect = false };
stream.LinkParsed += Console.WriteLine;
stream.Write("профиль:\n  имя Ада\n");
stream.Finish("следующая связь");
```

`ParseChunks` и `ParseChunksAsync` предоставляют нативные перечислители. Также
доступны `Position`, `Drain`, `Reset` и `MaxBufferSize`.

### Как был записан документ (CST)

Разбор сохраняет то, как был записан каждый ID. Кавычки не меняют ссылку: `1`
и `'1'` — одна и та же ссылка, поэтому `Equals`, `GetHashCode`, `ToString` и
`Format` работают как прежде. Каждая разобранная связь также хранит `RawId` —
ID точно в том виде, в каком он записан, и `Quote` — кавычку, в которую он
заключён:

```csharp
var link = new Parser().Parse("(t 1 '1')")[0];
var (bare, quoted) = (link.Values![1], link.Values[2]);
bare == quoted;                // true: одна и та же ссылка
(bare.RawId, bare.Quote);      // ("1", null)
(quoted.RawId, quoted.Quote);  // ("'1'", '\'')
link.ToString();               // "(t 1 1)"
```

`RawId` равен `null` у связей без ID, у связей, созданных в коде, и у связей,
полученных объединением путей по отступам; `StreamParser` его сохраняет. Для
связи, созданной в коде, его можно задать как
`new Link<string>("a") { RawId = "'a'" }` или `link.WithRawId("'a'")`.
`Link<T>.ReferenceQuote(raw)` возвращает кавычку одной полностью записанной
ссылки. `new Parser { Syntax = false }` (режим AST) не сохраняет эти данные.

`ParseCst(input)` возвращает конкретное синтаксическое дерево без потерь.
Каждый символ, включая комментарии, пустые строки, отступы, кавычки и концы
строк, принадлежит ровно одному токену, поэтому исходный текст всегда
восстанавливается:

```csharp
var cst = new Parser().ParseCst("(t 1 '1') # note\n");
cst.ToString(); // "(t 1 '1') # note\n"
cst.Tokens().Select(token => (token.Kind, token.Text));
// (OpenParen, "("), (Reference, "t"), (Whitespace, " "), ...
cst.ToSExpression();
// (document (line (group open_paren:"(" (line reference:"t" ...)
//   close_paren:")") whitespace:" " comment:"# note" newline:"\n"))
```

Узел `Document` содержит узлы `Line`. Строка содержит свои токены вплоть до
конца строки включительно. Узел `Group` содержит `(`, строки внутри и `)`.
Токены ссылок хранят `Value` (что означает ссылка) и `Quote`. `ParseCst`
выбрасывает `ParseException` ровно тогда, когда это делает `Parse`. См.
[разбор задачи 364](../docs/case-studies/issue-364/README.md).

## Примеры синтаксиса

### Дуплеты (2-кортежи)

```lino
папа (любитМаму: любит маму)
сын любитМаму
дочь любитМаму
все (любят маму)
```

### Триплеты (3-кортежи)

```lino
папа имеет машину
мама имеет дом
(папа и мама) счастливы
```

### N-кортежи со ссылками

```lino
(нотацияСвязей: нотация связей)
(Это тоже нотацияСвязей)
(нотацияСвязей поддерживает (неограниченное количество (ссылок) в каждой связи))
```

### Многострочные группы

Скобочная группа открывает *вложенный контекст*: её тело начинается заново с
нулевого уровня отступа и подчиняется тем же правилам, что и корень документа,
поэтому перенос строки внутри скобок — это структура, а не оформление.

```lino
value (
  id "1"
  label "one"
)
```

Документ выше разбирается в `(value ((id 1) (label one)))` — два потомка,
каждый из которых сам является связью, — а не в один плоский список, в котором
граница между `id` и `label` была бы потеряна. Тело, умещающееся в одну строку,
по-прежнему сворачивается в одну связь, так что `(a b c)` не меняется.

```csharp
var links = new Parser().Parse(@"value (
  id ""1""
  label ""one""
)");

Console.WriteLine(links[0]); // (value ((id 1) (label one)))
```

### Двоеточия, пустые кавычки и запись ссылок

Двоеточие вне кавычек отделяет идентификатор от значений. `(owl:Class)`
читается как `(owl: Class)`. Ссылку с двоеточием нужно взять в кавычки,
например `'owl:Class'`, `'12:30'`, `'std::string'` или `'https://example.com/a#b'`.

Чётная серия кавычек, за которой до конца строки идут только пробельные символы
(`a ""`), - пустая ссылка, что бы ни было на следующих строках; чётная серия,
сразу за которой идёт текст (`""x`), по-прежнему открывает ссылку, которая может
занимать несколько строк.

`Link<T>.QuoteReference` записывает одну ссылку так, чтобы парсер прочитал ровно
этот текст, а `Link<T>.NeedsQuoting` сообщает, нужны ли ей кавычки. Оба метода
намеренно осторожны: двоеточия, пробельные символы, скобки, кавычки и `#` в
начале всё равно берутся в кавычки, поэтому текст читается и старыми версиями.

```csharp
var links = new Parser().Parse("meeting: '12:30' 'https://example.com/a#b'\n");
Console.WriteLine(links[0]); // (meeting: '12:30' 'https://example.com/a#b')

Link<string>.QuoteReference("plain");  // plain
Link<string>.QuoteReference("12:30");  // '12:30'
Link<string>.QuoteReference("");       // ~1{}
Link<string>.NeedsQuoting("#release"); // true
```

### Комментарии

`#` скрывает остаток строки, на которой стоит, поэтому документ может нести
пояснения о самом себе:

```lino
# машины, на которые идёт выкладка
deploy staging # пока только staging
```

К моменту чтения документа обоих комментариев уже нет, остаётся одна связь
`(deploy staging)`. `#` открывает комментарий только там, где могла бы
начаться ссылка, поэтому `#` внутри токена (`issue#1047`) и `#` внутри ссылки
в кавычках (`"#"`) остаются обычными символами. В начале строки, после любого
отступа, `#` всегда открывает комментарий; дальше в строке - только если за ним
идёт пробельный символ, `(`, `)`, `:` или конец документа. Поэтому в
`a: b # why` и `a: b #` есть комментарий, а `tag #release` - это связь из `tag`
и `#release`: значение никогда не пропадает молча.

Форматтер соблюдает то же правило с другой стороны: ссылка, начинающаяся с `#`,
записывается в кавычках (`'#tag'`), поэтому написанный им документ читается
обратно как он сам.

Комментарии включены по умолчанию, а парсеру можно велеть снова читать `#` как
обычный символ - для документов, написанных до появления комментариев:

```csharp
var links = new Parser().Parse("# машины, на которые идёт выкладка\ndeploy staging # пока только staging\n");
Console.WriteLine(links[0]); // (deploy staging)

var plain = new Parser(comments: false);
Console.WriteLine(plain.Parse("# a b\n")[0]); // (# a b)
```

## Справочник API

### Классы

- **Parser\<TLinkAddress\>**: Основной класс парсера для преобразования строк в связи
  (`new Parser(comments: false)` читает `#` как обычный символ)
- **Link\<TLinkAddress\>**: Представляет одну связь с ID и значениями
- **LinksGroup\<TLinkAddress\>**: Контейнер для группировки связанных связей
- **ParseException**: Выбрасывается, когда документ не разбирается
- **CstNode** / **CstKind**: Конкретное синтаксическое дерево без потерь,
  которое возвращает `Parser.ParseCst`

### Обработка ошибок

`Parse` выбрасывает `ParseException`, сообщение которого говорит, где документ
перестал быть понятным, и цитирует сломанную строку с указателем под ней:

```csharp
try
{
    new Parser().Parse("ci_gate x\nstage: rust: nextest\n");
}
catch (ParseException error)
{
    Console.Error.WriteLine(error.Message);
    Console.Error.WriteLine($"{error.Line}:{error.Column} (смещение {error.Offset})");
}
```

```text
Syntax error at line 2, column 12: unexpected ":"
2 | stage: rust: nextest
  |            ^
```

`ParseException` наследуется от `FormatException`, поэтому вызывающий код,
который уже ловит `FormatException`, продолжает работать, и несет `Offset`,
`Line`, `Column`, `Found`, `LineText`, `Summary` и `Snippet` для кода, который
сообщает об ошибках сам.

### Ограничение вложенности

`Parser.MaxDepth` — насколько глубоко могут вкладываться связи (по умолчанию
`Parser.DefaultMaxDepth`, 64, одинаковое во всех реализациях). Каждая группа
в скобках и каждый уровень отступа — это один уровень, а строки документа
находятся на уровне 0, поэтому с `new Parser(comments: true, maxDepth: 1)`
`(a)` принимается, а `((a))`, `(a (b))` и группа на строке с отступом
отклоняются. Документ с более глубокой вложенностью отклоняется с
`ParseException`, у которого задан `MaxDepth`, а не разбирается рекурсивно,
пока не кончится стек, и исключение указывает на группу или строку, которая на
уровень глубже допустимого:

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

Для любой другой ошибки `MaxDepth` равен `null`. `StreamParser` сообщает о той
же ошибке через `StreamParseException`, у которого `ParseError` — это
`ParseException`, а `Line`, `Column` и `Offset` отсчитываются от начала потока.

### Методы расширения

- **IListExtensions.Format()**: Преобразует список связей обратно в строковый формат
- **ILinksGroupListExtensions**: Дополнительные операции для групп связей

## Зависимости

- .NET 10.0
- Microsoft.CSharp (4.7.0)
- Pegasus (4.1.0)
- Platform.Collections (0.3.2)

## Документация

Полная документация API:
[Link.Foundation.Links.Notation Documentation](https://link-foundation.github.io/links-notation/csharp/api/Link.Foundation.Links.Notation.html)
