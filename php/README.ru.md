# Парсер Links Notation для PHP

PHP-реализация парсера и форматтера нотации связей (lino).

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

### Composer

```bash
composer require link-foundation/links-notation
```

Либо добавьте зависимость в ваш `composer.json`:

```json
{
    "require": {
        "link-foundation/links-notation": "^0.35"
    }
}
```

### Локальная разработка

Для разработчиков, работающих с исходным кодом:

```bash
cd php
composer install
```

## Тесты

Запуск тестов:

```bash
composer run-script test
```

## Линтер

Проверка стиля кода (PSR-12):

```bash
composer run-script lint
```

Автоматическое исправление:

```bash
composer run-script lint:fix
```

## Использование

### Базовый разбор

```php
<?php

require __DIR__ . '/vendor/autoload.php';

use LinkFoundation\LinksNotation\Parser;

$parser = new Parser();

$input = <<<'LINO'
папа (любитМаму: любит маму)
сын любитМаму
дочь любитМаму
все (любят маму)
LINO;

foreach ($parser->parse($input) as $link) {
    echo $link, PHP_EOL;
}
```

### Работа со связями

```php
use LinkFoundation\LinksNotation\Link;

$parent = new Link('родитель', [new Link('ребёнок1'), new Link('ребёнок2')]);

echo $parent;                    // (родитель: ребёнок1 ребёнок2)
echo $parent->id;                // родитель
echo count($parent->values);     // 2
echo $parent->format(true);      // родитель: ребёнок1 ребёнок2
```

### Форматирование документа

```php
use LinkFoundation\LinksNotation\Formatter;
use LinkFoundation\LinksNotation\Parser;

$parser = new Parser();
$links = $parser->parse("папа любитМаму\nсын любитМаму");

echo Formatter::formatLinks($links);        // (папа любитМаму)\n(сын любитМаму)
echo Formatter::formatLinks($links, true);  // папа любитМаму\nсын любитМаму
```

### Настройки форматирования

```php
use LinkFoundation\LinksNotation\FormatConfig;
use LinkFoundation\LinksNotation\Link;

$link = new Link('id', [new Link('1'), new Link('2'), new Link('3'), new Link('4')]);

$config = new FormatConfig(maxInlineRefs: 3, preferInline: false);

echo $link->format($config);
// id:
//   1
//   2
//   3
//   4
```

### Вложенные структуры

```php
use LinkFoundation\LinksNotation\Formatter;
use LinkFoundation\LinksNotation\Parser;

$parser = new Parser();

$input = <<<'LINO'
родитель
  ребёнок1
  ребёнок2
    внук
LINO;

echo Formatter::formatLinks($parser->parse($input));
```

### Потоковый разбор

`StreamParser` принимает произвольные порции и вызывает callback только для
завершённых связей верхнего уровня. Установите `collect: false` для обработки с
ограниченной памятью.

```php
use LinkFoundation\LinksNotation\StreamParser;

$stream = new StreamParser(
    onLink: static fn ($link) => print "$link\n",
    collect: false,
);
$stream->write("профиль:\n  имя Ада\n");
$stream->finish('следующая связь');
```

`StreamParser::parseChunks($chunks)` возвращает ленивый `Generator`; также
доступны позиция, drain, reset и ограничение буфера.

### Как документ был записан

Разобранная связь помнит, как был записан её ID. `1` и `'1'` - по-прежнему одна
и та же ссылка, но `getRawId()` возвращает ID в точности так, как он записан,
а `getQuote()` - кавычку, в которую он заключён:

```php
[$link] = (new Parser())->parse("(t 1 '1')");
[, $bare, $quoted] = $link->values;

$bare->getRawId();    // '1'
$quoted->getRawId();  // "'1'"
$quoted->getQuote();  // "'"
$bare->getQuote();    // null
$bare->equals($quoted); // true
echo $link;             // (t 1 1)
```

`equals()`, `==`, форматирование, `__toString()`, `json_encode()` и
`serialize()` не учитывают эти метаданные. `getRawId()` равен `null` у связи без
ID, у связи, созданной в коде, и у связи, построенной объединением строк
документа с отступами. `new Parser(syntax: false)` (режим AST) их не сохраняет.

### Конкретное синтаксическое дерево

`parseCst()` возвращает конкретное синтаксическое дерево без потерь: каждый
символ, включая комментарии, пробелы и переводы строк, принадлежит ровно одному
токену, поэтому `(string) $cst === $input`.

```php
use LinkFoundation\LinksNotation\CstKind;

$cst = (new Parser())->parseCst("(t 1 '1') # note\n");
echo $cst->toSExpression();
// (document (line (group open_paren:"(" (line reference:"t" whitespace:" " reference:"1"
//   whitespace:" " reference:"'1'") close_paren:")") whitespace:" " comment:"# note" newline:"\n"))

foreach ($cst->tokens() as $token) {
    if ($token->kind === CstKind::REFERENCE) {
        echo $token->text(), ' => ', $token->value, ' ', $token->quote ?? '-', "\n";
    }
}
```

Сначала вход разбирается, поэтому `parseCst()` выбрасывает то же, что и
`parse()`; кроме того, при несбалансированных скобках он выбрасывает
`ParseException`. Подробности - в
[разборе issue 364](../docs/case-studies/issue-364/README.md).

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

### Отступы

```lino
родитель
  ребёнок1
  ребёнок2
    внук1
    внук2
```

### Синтаксис идентификатора с отступами

В этом примере внешняя база данных ищет запись по ID `3`.

```lino
3:
  папа
  любит
  маму
```

Эквивалентно записи:

```lino
(3: папа любит маму)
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

```php
$input = <<<'LINO'
value (
  id "1"
  label "one"
)
LINO;

echo Formatter::formatLinks($parser->parse($input)); // (value ((id 1) (label one)))
```

### Комментарии

`#` скрывает остаток строки, на которой стоит, поэтому документ может нести
пояснения о самом себе:

```lino
# машины, на которые идёт выкладка
deploy staging # пока только staging
```

К моменту чтения документа обоих комментариев уже нет, остаётся одна связь
`(deploy staging)`. `#` открывает комментарий в начале строки, а дальше по
строке - когда перед ним стоит пробельный символ, а после него пробельный
символ, скобка, двоеточие или конец документа. Любой другой `#` - обычный
символ: внутри токена (`issue#1047`), внутри ссылки в кавычках (`"#"`) и в
начале значения (`tag #release` читается как связь `tag` и `#release`).
`Comments::stripComments($document)` стирает ровно те комментарии, которые
пропускает парсер.

Двоеточие вне кавычек отделяет идентификатор от значений. `(owl:Class)`
читается как `(owl: Class)`. Ссылку с двоеточием нужно взять в кавычки,
например `'owl:Class'`, `'12:30'`, `'std::string'` или `'https://example.com/a#b'`.

Чётная серия кавычек, за которой идёт
пробельный символ, никогда не выходит за пределы своей строки, поэтому `a ""`
и `b ""` на следующей строке читаются как две связи с пустой ссылкой.

Форматтер соблюдает то же правило с другой стороны: ссылка, начинающаяся с `#`,
записывается в кавычках (`'#tag'`), поэтому написанный им документ читается
обратно как он сам.

Комментарии включены по умолчанию, а парсеру можно велеть снова читать `#` как
обычный символ - для документов, написанных до появления комментариев:

```php
$document = "# машины, на которые идёт выкладка\ndeploy staging # пока только staging\n";
echo Formatter::formatLinks((new Parser())->parse($document)); // (deploy staging)

$plain = new Parser(comments: false);
echo Formatter::formatLinks($plain->parse("# a b\n")); // (# a b)
```

### Строки с произвольным количеством кавычек

Любое количество одинаковых символов кавычек (`'`, `"` или `` ` ``) открывает
строку, и такое же количество её закрывает. Удвоение открывающей
последовательности внутри строки экранирует её.

```lino
("простая" 'простая' `простая`)
(""текст с " внутри"")
(```const x = 1;```)
```

## Справочник по API

### Классы

#### `LinkFoundation\LinksNotation\Parser`

Основной класс парсера, превращающий строки в связи.

- `__construct(int $maxInputSize = 10485760, int $maxDepth = Parser::DEFAULT_MAX_DEPTH, bool $comments = true,
  bool $syntax = true)` — создать парсер с ограничениями, с комментариями `#`, если `$comments` не `false`,
  и с сохранением записи ID, если `$syntax` не `false` (режим AST)
- `parse(string $input): Link[]` — разобрать строку lino и вернуть связи
  - выбрасывает `InvalidArgumentException`, если вход больше `$maxInputSize`
  - выбрасывает `LinkFoundation\LinksNotation\ParseException`, если вход не удалось разобрать
    или связи в нем вложены глубже `$maxDepth`
- `parseCst(string $input): CstNode` — разобрать и вернуть конкретное синтаксическое дерево без потерь
- `Parser::DEFAULT_MAX_DEPTH` — значение `$maxDepth` по умолчанию, 64, одинаковое во всех реализациях

`$maxDepth` — насколько глубоко могут вкладываться связи (по умолчанию 64).
Каждая группа в скобках и каждый уровень отступа — это один уровень, а строки
документа находятся на уровне 0, поэтому при `maxDepth: 1` `(a)` принимается,
а `((a))`, `(a (b))` и группа на строке с отступом отклоняются. Документ с более
глубокой вложенностью отклоняется с `ParseException`, а не разбирается
рекурсивно, пока у PHP не кончится память.

#### `LinkFoundation\LinksNotation\Link`

Представляет одну связь с идентификатором и значениями.

- `__construct(?string $id = null, ?Link[] $values = null)` — создать связь
- `public ?string $id` — идентификатор связи
- `public Link[] $values` — дочерние значения/связи
- `__toString(): string` — строковое представление связи
- `format(bool|FormatConfig $lessParentheses = false, bool $isCompoundValue = false): string` — форматирование связи
- `equals(mixed $other): bool` — структурное сравнение с другой связью
- `simplify(): Link` — развернуть связь, содержащую единственное значение
- `combine(Link $other): Link` — объединить две связи в одну
- `getValuesString(): string` — отформатировать значения без обрамляющей связи
- `toLinkOrIdString(): string` — вернуть идентификатор, если связь является простой ссылкой
- `static escapeReference(?string $reference): string` — заключить ссылку в кавычки при необходимости
- `static quoteReference(?string $reference): string` — та же функция, что `escapeReference`, под
  именем, общим для всех реализаций
- `static needsQuoting(string $reference): bool` — `true`, когда `quoteReference` изменила бы ссылку
- `getRawId(): ?string` / `setRawId(?string $rawId): void` — ID в точности так, как он записан в документе
- `getQuote(): ?string` — кавычка, в которую заключён ID, или `null`
- `static referenceQuote(?string $raw): ?string` — кавычка одной целой ссылки в кавычках или `null`

#### `LinkFoundation\LinksNotation\CstNode`

Узел (`document`, `line`, `group`) или токен (`whitespace`, `newline`,
`comment`, `open_paren`, `close_paren`, `colon`, `reference`) конкретного
синтаксического дерева; виды - константы `CstKind`.

- `public string $kind`, `public CstNode[] $children` — пусто у токена
- `public ?string $value` — значение токена ссылки
- `public ?string $quote` — кавычка токена ссылки в кавычках
- `text(): string`, `__toString(): string` — точный текст
- `tokens(): CstNode[]` — все токены в порядке документа
- `toSExpression(): string` — дерево в виде S-выражения

#### `LinkFoundation\LinksNotation\Formatter`

- `static formatLinks(Link[] $links, bool|FormatConfig $lessParentheses = false): string` — форматирование документа

#### `LinkFoundation\LinksNotation\FormatConfig`

Параметры форматирования.

- `lessParentheses` — опускать внешние скобки (по умолчанию `false`)
- `maxLineLength` — длина строки, после которой применяются отступы (по умолчанию `80`)
- `indentLongLines` — включить правило длины строки (по умолчанию `false`)
- `maxInlineRefs` — количество ссылок в строке, после которого применяются отступы (по умолчанию `null`)
- `groupConsecutive` — объединять подряд идущие связи с одинаковым идентификатором (по умолчанию `false`)
- `indentString` — строка одного уровня отступа (по умолчанию два пробела)
- `preferInline` — по возможности оставлять связи в одну строку (по умолчанию `true`)
- `shouldIndentByLength(string $line): bool`
- `shouldIndentByRefCount(int $refCount): bool`

#### `LinkFoundation\LinksNotation\ParseException`

Исключение, выбрасываемое при ошибке разбора. Когда связи в документе вложены
глубже `$maxDepth`, оно указывает на группу или строку, которая на уровень
глубже допустимого:

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

- `getMaxDepth(): ?int` — наибольшая допустимая глубина вложенности, если
  документ вложен глубже; `null` для любой другой ошибки
- `getLineNumber(): ?int`, `getColumn(): ?int` — где начинается группа или
  строка, считая с 1
- `getOffset(): ?int` — та же позиция как смещение в байтах от начала документа
- `getLineText(): ?string` — строка с ошибкой в том виде, в каком она написана
- `getSnippet(): ?string` — строка с ошибкой и указателем под столбцом ошибки

`StreamParser` сообщает о той же ошибке через `StreamParseException`, у которого
`parseError` — это `ParseException`, а строка, столбец и смещение отсчитываются
от начала потока.

## Структура проекта

- `src/Link.php` — структура данных связи
- `src/Formatter.php` — форматирование документа
- `src/FormatConfig.php` — параметры форматирования
- `src/Parser.php` — реализация парсера
- `src/ParseException.php` — исключение разбора
- `src/CstNode.php`, `src/CstKind.php`, `src/CstBuilder.php` — конкретное синтаксическое дерево
- `tests/` — набор тестов PHPUnit

## Требования

- PHP 8.4 или новее
- расширение `ext-mbstring`
- Composer 2

## Информация о пакете

- Пакет: `link-foundation/links-notation`
- Пространство имён: `LinkFoundation\LinksNotation`
- Лицензия: Unlicense (см. [LICENSE](../LICENSE))
