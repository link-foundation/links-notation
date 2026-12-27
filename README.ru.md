# [links-notation](https://github.com/link-foundation/links-notation) (languages: [en](README.md) • ru)

| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия npm пакета и количество загрузок](https://img.shields.io/npm/v/links-notation?label=npm&style=flat)](https://www.npmjs.com/package/links-notation) | **[JavaScript](js/README.ru.md)** |
|:-|-:|:-|
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия Crates.io и количество загрузок](https://img.shields.io/crates/v/links-notation?label=crates.io&style=flat)](https://crates.io/crates/links-notation) | **[Rust](rust/links-notation/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия NuGet пакета и количество загрузок](https://img.shields.io/nuget/v/Link.Foundation.Links.Notation?label=nuget&style=flat)](https://www.nuget.org/packages/Link.Foundation.Links.Notation) | **[C#](csharp/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия PyPI и количество загрузок](https://img.shields.io/pypi/v/links-notation?label=pypi&style=flat)](https://pypi.org/project/links-notation/) | **[Python](python/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия Maven Central](https://img.shields.io/maven-central/v/io.github.link-foundation/links-notation?label=maven&style=flat)](https://central.sonatype.com/artifact/io.github.link-foundation/links-notation) | **[Java](java/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия Packagist и количество загрузок](https://img.shields.io/packagist/v/link-foundation/links-notation?label=packagist&style=flat)](https://packagist.org/packages/link-foundation/links-notation) | **[PHP](php/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Выпуск на GitHub](https://img.shields.io/github/v/release/link-foundation/links-notation?filter=cpp_*&label=release&style=flat)](https://github.com/link-foundation/links-notation/releases?q=cpp_&expanded=true) | **[C++](cpp/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Swift Package Manager](https://img.shields.io/badge/SwiftPM-compatible-F05138?logo=swift&style=flat)](swift/README.ru.md#установка) | **[Swift](swift/README.ru.md)** |
| [![Состояние Actions](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml) | [![Версия Maven Central](https://img.shields.io/maven-central/v/io.github.link-foundation/links-notation-kotlin?label=maven&style=flat)](https://central.sonatype.com/artifact/io.github.link-foundation/links-notation-kotlin) | **[Kotlin](kotlin/README.ru.md)** |

[![Gitpod](https://img.shields.io/badge/Gitpod-ready--to--code-blue?logo=gitpod)](https://gitpod.io/#https://github.com/link-foundation/links-notation)
[![Open in GitHub Codespaces](https://img.shields.io/badge/GitHub%20Codespaces-Open-181717?logo=github)](https://github.com/codespaces/new?hide_repo_select=true&ref=main&repo=link-foundation/links-notation)

[![Codacy Badge](https://api.codacy.com/project/badge/Grade/4e7eb0a883e9439280c1097381d46b50)](https://app.codacy.com/gh/link-foundation/links-notation?utm_source=github.com&utm_medium=referral&utm_content=link-foundation/links-notation&utm_campaign=Badge_Grade_Settings)
[![CodeFactor](https://www.codefactor.io/repository/github/link-foundation/links-notation/badge)](https://www.codefactor.io/repository/github/link-foundation/links-notation)

Начните с **безымянных связей**. В строке `defaults timeout-ms 60000`
три упорядоченные ссылки. Повторное имя ссылается на тот же узел во всём
графе. Отступ не создаёт отдельного пространства имён. Внешние имена
можно использовать без локального определения.

Библиотека классов Link Foundation Link.Foundation.Links.Notation.

![introduction](./docs/comparison/comparison.svg "сравнение json, xml и lino")

Эта библиотека дает вам возможность преобразовать любую строку,
содержащую обозначение связей, в список связей и форматировать этот
список обратно в строку после внесения изменений.

## Быстрый старт

Независимые утверждения удобно записывать по одному на строку.
Ссылки можно повторять.

```lino
defaults timeout-ms 900000
defaults json true
tool codex reasoning-effort high
tool claude model sonnet
profile review read-only true
profile review timeout-ms 300000
```

Если нужна одна запись с двумя полями, заключите пары в скобки.
Получится один безымянный корень с двумя упорядоченными связями.

```lino
(
  timeout-ms 60000
  json true
)
```

Отступы под обычной ссылкой задают пути. В этом каталоге языков пять
корней, по одному на каждый шаг. В обоих языках одинаковый порядок
слов, поэтому оба пути заканчиваются ссылкой на один узел `SVO`.

```lino
languages
  language en
    word-order SVO
  language ru
    word-order SVO
```

Выбирайте структуру по тому, как приложение читает данные.
См. [семь примеров из проектов][styles] с правилами, группами полей,
схемами, путями и идентификаторами базы данных.

[styles]: examples/styles/README.md

Что требует постоянного идентификатора и где он используется?
Двоеточие с телом определяет узел. Без значений `name:` остаётся
ссылкой, как и `name`. Здесь два профиля разделяют одну политику.

```lino
review-policy:
  read-only true
  timeout-ms 300000
profile review uses review-policy
profile audit uses review-policy
```

| При разборе | После разрешения ссылок |
| --- | --- |
| `[defaults, json, true]` без ID | Три ребра в том же порядке |
| Два листа `review-policy` | Оба указывают на узел политики |

Приложение определяет единицы времени и правила объединения настроек.

### Повторное использование отношения

```lino
inventory first implementations js
inventory second implementations rust
```

Здесь даже `inventory`, `first` и `second` — ссылки.
См. [проверку примеров и руководство по миграции](docs/checking-documents.md).

### C&#35;

```csharp
var parser = new Link.Foundation.Links.Notation.Parser();
var links = parser.Parse("defaults timeout-ms 60000");
```

### JavaScript

```javascript
import { Parser } from 'links-notation';
const parser = new Parser();
const links = parser.parse("defaults timeout-ms 60000");
```

### Rust

```rust
use links_notation::parse_lino;
let links = parse_lino("defaults timeout-ms 60000").unwrap();
```

### Python

```python
from links_notation import Parser
parser = Parser()
links = parser.parse("defaults timeout-ms 60000")
```

### Java

```java
import io.github.linkfoundation.linksnotation.Parser;
Parser parser = new Parser();
List<Link> links = parser.parse("defaults timeout-ms 60000");
```

### PHP

```php
use LinkFoundation\LinksNotation\Parser;
$parser = new Parser();
$links = $parser->parse("defaults timeout-ms 60000");
```

### C++

```cpp
#include "links_notation.hpp"
std::vector<links_notation::Link> links = links_notation::parse("defaults timeout-ms 60000");
```

### Swift

```swift
import LinksNotation
let links = try Parser().parse("defaults timeout-ms 60000")
```

### Kotlin

```kotlin
import io.github.linkfoundation.linksnotation.Parser
val links = Parser().parse("defaults timeout-ms 60000")
```

## Примеры

### Нотация связей

#### Дуплеты (2-кортежи)

```lino
папа (любитМаму: любит маму)
сын любитМаму
дочь любитМаму
все (любят маму)
```

#### Триплеты (3-кортежи)

```lino
папа имеет машину
мама имеет дом
(папа и мама) счастливы
```

#### Последовательности (N-кортежи)

```lino
Я дружелюбный ИИ.
(Я тоже дружелюбный ИИ.)
(нотацияСвязей: нотация связей)
(Это тоже нотацияСвязей)
(нотацияСвязей поддерживает (неограниченное количество (ссылок) в каждой связи))
(последовательность (ссылок) окруженная скобками это связь)
скобки могут быть опущены если вся строка это одна связь
```

#### Синтаксис с отступами

Связи также могут записываться с отступами, для лучшей читаемости:

В этом примере внешняя база данных ищет запись по ID `3`.

```lino
3:
  papa
  loves
  mama
```

Это эквивалентно записи:

```lino
(3: papa loves mama)
```

В JavaScript, C++, Swift и Kotlin доступен `parseGroups` (`parse_groups` в C++).
Для отступного ID, например `x:\n  a\n  b`, элемент `x:` имеет пустой
список значений, а его дети — ссылки `a` и `b`. Свёртка детей в значения
элемента даёт `(x: a b)`, как канонический `parse`. Явное `(a)` сохраняет
связь с одним значением; обычный заголовок `x: kind` сохраняет прежние
дочерние связи и развёртку путей. Начиная с 0.30.2, ссылка в листе доступна
как `child.element`, а не `child.element.values[0]`.

#### Многострочные группы

Скобочная группа открывает *вложенный контекст*: её тело начинается заново с
нулевого уровня отступа и подчиняется тем же правилам, что и корень документа,
поэтому перенос строки внутри скобок — это структура, а не оформление.

```lino
value (
  id "1"
  label "one"
)
```

Читается как `(value ((id 1) (label one)))` — два потомка, каждый из которых
сам является связью, — а не как один плоский список, в котором граница между
`id` и `label` была бы потеряна. Отступы внутри группы работают ровно так же,
как в корне, а тело, умещающееся в одну строку, по-прежнему сворачивается в
одну связь, так что `(a b c)` не меняется.

Все десять реализаций читают это одинаково: тесты каждой из них читают
приведённый выше документ как общий пример `context` из
[`parity/text-fixtures.json`](parity/text-fixtures.json), а
`experiments/issue-282/parity` разбирает его восемью более ранними
реализациями рядом и падает, если хотя бы одна прочитает его иначе. Полные правила описаны в
[грамматике](docs/grammar/GRAMMAR.md).

#### Комментарии

`#` скрывает остаток строки, на которой стоит, поэтому документ может нести
пояснения о самом себе:

```lino
# машины, на которые идёт выкладка
deploy staging # пока только staging
```

Это одна связь `(deploy staging)`: к моменту чтения документа обоих
комментариев уже нет. `#` открывает комментарий в начале строки, а дальше по
строке - когда перед ним пробельный символ, а после него пробельный символ,
скобка, двоеточие или конец документа. Любой другой `#` - обычный символ:
внутри токена (`issue#1047`), внутри ссылки в кавычках (`"#"`) и в начале
значения, поэтому `tag #release` - это связь `tag` и `#release`.

Форматтер соблюдает то же правило с другой стороны: ссылка, начинающаяся с `#`,
записывается в кавычках (`'#tag'`), поэтому написанный им документ читается
обратно как он сам. Каждая реализация предоставляет это экранирование как
`quoteReference` и `needsQuoting` (в стиле именования своего языка).

#### Двоеточия внутри ссылок

Двоеточие вне кавычек отделяет идентификатор от значений. `(owl:Class)`
читается как `(owl: Class)`. Ссылку с двоеточием нужно взять в кавычки,
например `'owl:Class'`, `'12:30'`, `'std::string'` или `'https://example.com/a#b'`.

Идентификатор — одна строка. Запись `'a b': c d` задаёт идентификатор `a b`.
Отступы задаются пробелами. В группе с отступом вынесите открывающую или
закрывающую скобку на отдельную строку. Символ `#` в начале строки открывает
комментарий, поэтому такое имя записывается как `'#tag'`. Символы `//` —
обычная ссылка.

См. [спецификацию грамматики](docs/grammar/grammar.lino),
[форматирование дуплетов](docs/duplet-format.md) и
[разрешение ссылок в граф](docs/reference-graphs.md).

#### Пустые пары кавычек

`""`, `''` и ``` `` ``` - это пустая ссылка, а чётная серия кавычек, за которой
следует пробельный символ, никогда не выходит за пределы своей строки, поэтому

```lino
a ""
b ""
```

это две связи, `(a "")` и `(b "")`. Одиночный символ `"` записывается как
`'"'`.

Комментарии включены по умолчанию во всех реализациях, и любому парсеру можно
велеть снова читать `#` как обычный символ - для документов, написанных до
появления комментариев; настройки парсера описаны в README каждого языка.

Это означает что *этот* текст тоже является нотацией связей. Так что
большинство текстов в мире уже может быть распарсено как нотация
связей. Это делает нотацию связей самой простой и
естественной/интуитивной/нативной.

## Что такое Нотация Связей?

Нотация Связей (Lino) - это простой, интуитивный формат для
представления структурированных данных в виде связей между
~~сущностями~~ ссылками на связи. Он разработан для того, чтобы быть:

- **Естественным**: Большинство текстов уже может быть распарсено как нотация связей
- **Гибким**: Поддерживает любое количество ссылок в каждой связи
- **Универсальным**: Может представлять дублеты, триплеты и N-кортежи
- **Иерархическим**: Поддерживает вложенные структуры с отступами

Нотация использует две основные концепции:

- **Ссылки**: Указывают на другие связи (как переменные или идентификаторы)
- **Связи**: Соединяют ссылки вместе с опциональными идентификаторами

## Потоковый разбор

Каждая поддерживаемая реализация умеет разбирать произвольные порции входных
данных, включая посимвольную и построчную подачу. Связь верхнего уровня
выдаётся только после завершения её дочерних строк с отступами, многострочных
ссылок в кавычках и контекстов в скобках. Каждую завершённую запись проверяет
основной парсер, поэтому потоковый разбор использует тот же синтаксис и даёт тот
же результат, что и разбор целого документа.

| Язык | Push API | Ленивый/нативный адаптер |
| --- | --- | --- |
| C# | событие `LinkParsed` | `IEnumerable` / `IAsyncEnumerable` |
| JavaScript | события `link`, `error` и `end` | синхронные / асинхронные итераторы |
| Rust | callback-и связей и ошибок | `Iterator` |
| Python | callback связи | генератор / асинхронный генератор |
| Go | callback и `io.Writer` | `iter.Seq2` |
| Java | `Consumer<Link>` | `Stream<Link>` |
| PHP | callable | `Generator` |
| C++ | callback-и `on_link` / `on_error` | `ChunkedLinks` / `parse_chunks` |
| Swift | обработчики `onLink` / `onError` | `Sequence` / `AsyncSequence` |
| Kotlin | обработчики `onLink`, `onError` и `onEnd` | `Sequence` через `StreamParser.parse` |

Все варианты поддерживают запись/подачу порций, завершение потока, абсолютную
позицию, reset/drain и ограничение размера незавершённой записи. По умолчанию
связи накапливаются; отключите накопление, чтобы callback-и или ленивый
итератор работали с ограниченной памятью. См. [эксперимент проверки паритета](experiments/issue-197/README.md)
и README соответствующего языка.

## Как документ был записан

`1` и `'1'` - одна и та же ссылка, поэтому сравнение и форматирование не
различают `(t 1 '1')` и `(t 1 1)`. Но парсер запоминает, как был записан каждый
ID: у каждой разобранной связи с ID есть исходный текст (`'1'`) и кавычка
(`'`). Эти метаданные включены по умолчанию, а режим AST их не сохраняет. Для
всего текста каждая реализация также возвращает конкретное синтаксическое
дерево (CST) без потерь: каждый символ, включая комментарии, пробелы, пустые
строки и переводы строк, принадлежит ровно одному токену, поэтому текст дерева
равен документу.

| Язык | Исходный текст и кавычка | Режим AST | CST |
| --- | --- | --- | --- |
| C# | `RawId`, `Quote` | `new Parser { Syntax = false }` | `ParseCst` |
| JavaScript | `rawId`, `quote` | `new Parser({ syntax: false })` | `parseCst` |
| Rust | `parse_lino_to_syntax_links` → `raw_id()`, `quote()` | `parse_lino` | `parse_lino_to_cst` |
| Python | `raw_id`, `quote` | `Parser(syntax=False)` | `parse_cst` |
| Go | `RawID`, `Quote()` | `Parser.Syntax = false` | `ParseCst` |
| Java | `getRawId()`, `getQuote()` | `new Parser(comments, false)` | `parseCst` |
| PHP | `getRawId()`, `getQuote()` | `new Parser(syntax: false)` | `parseCst` |
| C++ | `raw_id`, `quote()` | `ParserOptions::syntax = false` | `parse_cst` |
| Swift | `rawId`, `quote` | `ParserOptions(syntax: false)` | `parseCst` |
| Kotlin | `rawId`, `quote` | `Parser(ParserOptions(syntax = false))` | `parseCst` |

Каждая реализация проверяет общие эталонные данные из
[`parity/syntax-fixtures.json`](parity/syntax-fixtures.json) и в точности
восстанавливает каждый общий пример из его CST. Подробности - в
[разборе issue 364](docs/case-studies/issue-364/README.md).

## Документация

Для подробных руководств по реализации и справочников API смотрите
документацию для конкретных языков:

- **[Документация C#](https://link-foundation.github.io/links-notation/csharp/api/Link.Foundation.Links.Notation.html)**
  \- Полный справочник API
- **[PDF Документация](https://link-foundation.github.io/links-notation/csharp/Link.Foundation.Links.Notation.pdf)**
  \- Полный справочник для офлайн чтения
- **[README C#](csharp/README.ru.md)** - Руководство по установке и использованию
- **[README JavaScript](js/README.ru.md)** - Руководство для современной
  веб-разработки
- **[README Rust](rust/links-notation/README.ru.md)** - Руководство по
  высокопроизводительному парсингу
- **[README Python](python/README.ru.md)** - Руководство по работе с пакетом Python
- **[README Go](go/README.ru.md)** - Руководство по работе с пакетом Go
- **[README Java](java/README.ru.md)** - Руководство по работе с пакетом Java/Maven
- **[README PHP](php/README.ru.md)** - Руководство по работе с пакетом PHP/Composer
- **[README C++](cpp/README.ru.md)** - Руководство по библиотеке C++17/CMake
- **[README Swift](swift/README.ru.md)** - Руководство по пакету Swift
- **[README Kotlin](kotlin/README.ru.md)** - Руководство по библиотеке Kotlin Multiplatform/Gradle

Дополнительные ресурсы:

- [Грамматика](docs/grammar/GRAMMAR.md) - Нотация в EBNF, с подробно описанными
  правилами отступов и вложенных контекстов
  ([синтаксические диаграммы](docs/grammar/syntax-diagrams.md))
- [Сравнение тестовых сценариев](TEST_CASE_COMPARISON.md) - Сравнение
  тестового покрытия по всем десяти реализациям, тест за тестом
- [Теория связей 0.0.2](https://habr.com/ru/articles/804617/) -
  Теоретическая основа, которую Нотация Связей полностью поддерживает

## Тестовое покрытие и паритет реализаций

Все десять реализаций (C#, JavaScript, Rust, Python, Go, Java, PHP, C++, Swift, Kotlin) сохраняют
**эквивалентную базовую функциональность**, и совпадение проверяется тест за тестом,
а не декларируется:

<!-- test-counts:start -->
| Язык | Тестов | Категорий тестов |
| --- | --- | --- |
| Python | 305 | 32 |
| JavaScript | 394 | 40 |
| Rust | 454 | 36 |
| C# | 350 | 33 |
| Go | 186 | 24 |
| Java | 237 | 22 |
| PHP | 290 | 29 |
| C++ | 403 | 35 |
| Swift | 372 | 38 |
| Kotlin | 381 | 36 |
<!-- test-counts:end -->

Таблицу записывает `scripts/create-test-case-comparison.mjs`: он читает сами файлы тестов
и заодно формирует [TEST_CASE_COMPARISON.md](TEST_CASE_COMPARISON.md) - полную матрицу того,
в какой реализации какой тест есть, где каждая ячейка ссылается на код теста. Workflow `docs`
запускает этот скрипт с `--check` на каждом pull request, поэтому тест, добавленный в одном
языке и забытый в остальных, виден как пробел в матрице, а не как молча устаревший README.

### Известные различия реализаций

Часть особенностей специфична для языка и оставлена намеренно:

- **`LinksGroup`** - разобранная группа связей как один объект - есть в
  [JavaScript](js/src/LinksGroup.js), [C#](csharp/Link.Foundation.Links.Notation/LinksGroup.cs),
  [Java](java/src/main/java/io/github/linkfoundation/linksnotation/LinksGroup.java),
  [C++](cpp/include/links_notation/links_group.hpp),
  [Swift](swift/Sources/LinksNotation/LinksGroup.swift) и
  [Kotlin](kotlin/src/commonMain/kotlin/io/github/linkfoundation/linksnotation/LinksGroup.kt).
  Python, Rust, Go и PHP представляют ту же структуру вложенными значениями
  `Link`.
- **Преобразование кортежей** - создание связи из кортежа языка - есть там, где у языка есть
  подходящий синтаксис: [C#](csharp/Link.Foundation.Links.Notation/Link.cs) через неявные операторы
  и [Rust](rust/links-notation/src/lib.rs) через реализации `From`.

Эти различия сделаны намеренно и не влияют на базовый разбор и форматирование.

## Бинарная нотация связей

[Спецификация версии 1](docs/protocol/binary-links-notation.md) определяет общий
формат пакетов и отображение документов LiNo на связи. JavaScript, Python, Rust,
C#, Go, Java, PHP, C++, Swift и Kotlin предоставляют кодеки рядом с текстовыми парсерами и
проверяют одни и те же
[эталонные векторы](docs/protocol/binary-links-notation-vectors.txt).
[Пример взаимодействия языков](examples/binary/README.md) показывает параметры
кодирования и побайтовую совместимость.
