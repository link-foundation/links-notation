# Парсер Links Notation для Rust

Реализация парсера Links Notation для Rust с использованием библиотеки
комбинаторов парсеров nom.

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
например общей политике двух профилей. См. [руководство](../../docs/checking-documents.md).

## Установка

Минимальная поддерживаемая версия Rust (MSRV) — **1.87**, в том числе для
необязательного крейта `links-notation-macro`. CI собирает и тестирует проект
на Rust 1.87 и stable.

Добавьте это в ваш `Cargo.toml`:

```toml
[dependencies]
links-notation = { path = "." }  # Для локальной разработки
# Или из реестра:
# links-notation = "0.35.1"
```

### Из исходного кода

Клонируйте репозиторий и соберите:

```bash
git clone https://github.com/link-foundation/links-notation.git
cd links-notation/rust
cargo build
```

## Сборка

Сборка проекта:

```bash
cargo build
```

Сборка с оптимизациями:

```bash
cargo build --release
```

## Тестирование

Запуск тестов:

```bash
cargo test
```

Запуск тестов с выводом:

```bash
cargo test -- --nocapture
```

## Использование

### Базовый парсинг

```rust
use links_notation::{parse_lino, LiNo};

fn main() {
    // Парсинг строки в формате Links Notation
    let input = r#"папа (любитМаму: любит маму)
сын любитМаму
дочь любитМаму
все (любят маму)"#;

    match parse_lino(input) {
        Ok(parsed) => {
            println!("Распарсено: {}", parsed);

            // Обращение к структуре
            if let LiNo::Link { values, .. } = parsed {
                for link in values {
                    println!("Связь: {}", link);
                }
            }
        }
        Err(e) => eprintln!("Ошибка парсинга: {}", e),
    }
}
```

### Работа со связями

```rust
use links_notation::LiNo;

// Создание связей программно
let reference = LiNo::Ref("некоторое_значение".to_string());
let link = LiNo::Link {
    id: Some("родитель".to_string()),
    values: vec![
        LiNo::Ref("ребенок1".to_string()),
        LiNo::Ref("ребенок2".to_string()),
    ],
};

// Проверка типов связей
if link.is_link() {
    println!("Это связь");
}
if reference.is_ref() {
    println!("Это ссылка");
}
```

### Форматирование вывода

```rust
use links_notation::parse_lino;

let input = "(родитель: ребенок1 ребенок2)";
let parsed = parse_lino(input).unwrap();

// Обычное форматирование (в скобках)
println!("Обычное: {}", parsed);

// Альтернативное форматирование (построчно)
println!("Альтернативное: {:#}", parsed);
```

### Обработка различных форматов ввода

```rust
use links_notation::parse_lino;

// Формат одной строки
let single_line = "идентификатор: значение1 значение2";
let parsed = parse_lino(single_line)?;

// Формат в скобках
let parenthesized = "(идентификатор: значение1 значение2)";
let parsed = parse_lino(parenthesized)?;

// Многострочный с отступами
let indented = r#"родитель
  ребенок1
  ребенок2"#;
let parsed = parse_lino(indented)?;

// Кавычки в идентификаторах и значениях
let quoted = r#"("идентификатор с пробелами": "значение с пробелами")"#;
let parsed = parse_lino(quoted)?;
```

### Потоковый разбор

`StreamParser` принимает произвольные порции и вызывает callback-и только для
завершённых связей верхнего уровня. Отключите накопление для обработки с
ограниченной памятью.

```rust
use links_notation::StreamParser;

let mut stream = StreamParser::new();
stream.set_collect(false).on_link(|link| println!("{link}"));
stream.write("профиль:\n  имя Ада\n")?;
stream.write("следующая связь")?;
stream.finish()?;
```

`StreamParser::parse_chunks(chunks)` возвращает ленивый `Iterator`. Также
доступны позиция, drain, reset и ограничение буфера. См.
[исполняемый пример](examples/streaming_parser.rs).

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

### Структура с отступами

```lino
родитель
  ребенок1
  ребенок2
    внук1
    внук2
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

```rust
use links_notation::{format_links, parse_lino_to_links};

let input = r#"value (
  id "1"
  label "one"
)"#;

let links = parse_lino_to_links(input)?;
println!("{}", format_links(&links)); // (value ((id 1) (label one)))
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
в кавычках (`"#"`) остаются обычными символами. В начале строки, после отступа, `#` всегда
открывает комментарий, а дальше в строке — только если за ним идёт пробельный
символ, `(`, `)`, `:` или конец документа, поэтому `deploy staging #` и
`a b #(note)` содержат комментарий, а `tag #release` — это связь `tag` и
`#release`: значение никогда не пропадает молча.

Форматтер соблюдает то же правило с другой стороны: ссылка, начинающаяся с `#`,
записывается в кавычках (`'#tag'`), поэтому написанный им документ читается
обратно как он сам.

Комментарии включены по умолчанию, а парсеру можно велеть снова читать `#` как
обычный символ - для документов, написанных до появления комментариев:

```rust
use links_notation::{format_links, parse_lino_to_links, parse_lino_to_links_with_config, ParserConfig};

let document = "# машины, на которые идёт выкладка\ndeploy staging # пока только staging\n";
let links = parse_lino_to_links(document)?;
println!("{}", format_links(&links)); // (deploy staging)

let config = ParserConfig::without_comments();
let links = parse_lino_to_links_with_config("# a b\n", &config)?;
println!("{}", format_links(&links)); // (# a b)
```

### Двоеточия внутри ссылок

Двоеточие вне кавычек отделяет идентификатор от значений. `(owl:Class)`
читается как `(owl: Class)`. Ссылку с двоеточием нужно взять в кавычки,
например `'owl:Class'`, `'12:30'`, `'std::string'` или `'https://example.com/a#b'`.

### Как были записаны ссылки

`parse_lino_to_links` читает, что означает каждая ссылка, поэтому `1` и `'1'` -
одна и та же ссылка. `parse_lino_to_syntax_links` читает те же связи, но
хранит каждый ID в `SyntaxReference`: в нём есть `value` и `raw` - текст, в
точности как ссылка записана; `quote()` возвращает её кавычку. Сравнение,
хеширование и форматирование учитывают только значение, а `into_values()` (или
`LiNo::<String>::from`) превращает связи обратно в обычные:

```rust
use links_notation::{format_links, parse_lino_to_syntax_links, LiNo};

let links = parse_lino_to_syntax_links("(t 1 '1')")?;
let LiNo::Link { values, .. } = &links[0] else { unreachable!() };
assert_eq!(values[1], values[2]);
assert_eq!((values[1].raw_id(), values[1].quote()), (Some("1"), None));
assert_eq!((values[2].raw_id(), values[2].quote()), (Some("'1'"), Some('\'')));
let plain: Vec<LiNo<String>> = links.into_iter().map(LiNo::into_values).collect();
assert_eq!(format_links(&plain), "(t 1 1)");
```

Исходный текст берётся из документа в том виде, в каком он передан, вместе с
комментариями. У связи без записанного ID (группы или пути, собранного по
отступам) его нет. `reference_quote(raw)` определяет кавычку по одному тексту.
`StreamParser::syntax()` (и `StreamParser::parse_syntax_chunks`) читает из потока
те же связи `LiNo<SyntaxReference>`; `StreamParser::new()` остаётся в режиме AST.

### Синтаксическое дерево без потерь

`parse_lino_to_cst` возвращает конкретное синтаксическое дерево, токены которого
содержат каждый символ документа, поэтому его печать в точности возвращает
документ: пробелы, комментарии, переводы строк и запись каждой ссылки. Он
отклоняет ровно то, что отклоняет парсер.

```rust
use links_notation::parse_lino_to_cst;

let cst = parse_lino_to_cst("(t 1 '1') # note\n")?;
assert_eq!(cst.to_string(), "(t 1 '1') # note\n");
for token in cst.tokens() {
    println!("{} {:?} {:?}", token.kind, token.text(), token.quote);
}
println!("{}", cst.to_s_expression());
```

Дерево - это `document` из строк `line`; `group` содержит свой `open_paren`,
свои строки и `close_paren`. Токены: `whitespace`, `newline`, `comment`,
`colon`, `open_paren`, `close_paren` и `reference`; токен ссылки также хранит
`value` и `quote`. Подробности - в
[разборе issue 364](../../docs/case-studies/issue-364/README.md).

## Справочник API

### Перечисления

#### `LiNo<T>`

Представляет либо связь, либо ссылку:

- `Link { id: Option<T>, values: Vec<Self> }` - Связь с опциональным ID и
  дочерними значениями
- `Ref(T)` - Ссылка на другую связь

### Методы

#### Методы для `LiNo<T>`

- `is_ref() -> bool` - Возвращает true, если это ссылка
- `is_link() -> bool` - Возвращает true, если это связь

### Функции

#### `parse_lino(document: &str) -> Result<LiNo<String>, ParseError>`

Парсит строку документа Links Notation и возвращает распарсенную структуру или ошибку.

#### `parse_lino_with_config(document: &str, config: &ParserConfig) -> Result<LiNo<String>, ParseError>`

Парсит так же, но с настроенным парсером. `parse_lino_to_links` и
`parse_lino_to_links_with_config` — та же пара функций, возвращающая связи
верхнего уровня, а не одну связь-документ.

#### `quote_reference(reference: &str) -> String` и `needs_quoting(reference: &str) -> bool`

`quote_reference` записывает одну ссылку так, чтобы парсер прочитал её обратно
ровно этим текстом: в кавычках или версионным литералом, только если иначе
нельзя (`12:30` → `'12:30'`, пустая строка → `~1{}`). `needs_quoting` сообщает,
нужно ли это. Обе функции осторожны: двоеточие, пробельные символы, скобки,
кавычки и `#` в начале всегда берутся в кавычки.

### Настройка

#### `ParserConfig`

- `comments: bool` — открывает ли `#` комментарий до конца строки
  (по умолчанию `true`). В начале строки `#` всегда открывает комментарий,
  а дальше в строке — только если за ним идёт пробельный символ, `(`, `)`, `:`
  или конец документа, поэтому `tag #release` — это связь `tag` и `#release`
- `max_depth: usize` — насколько глубоко могут быть вложены связи: каждая
  группа в скобках и каждый уровень отступа — это один уровень
  (по умолчанию `DEFAULT_MAX_DEPTH`, 64)
- `ParserConfig::new()` — значения по умолчанию
- `ParserConfig::without_comments()` — `#` как обычный символ
- `ParserConfig::new().with_max_depth(n)` — отклонять связи, вложенные глубже `n`

### Форматирование

Трейт `Display` реализован для `LiNo<T>` где `T: ToString`:

- Обычный формат: `format!("{}", lino)` - Вывод в скобках
- Альтернативный формат: `format!("{:#}", lino)` - Построчный вывод

## Зависимости

- nom (8.0) - Библиотека комбинаторов парсеров

## Обработка ошибок

Ошибка разбора сообщает, где документ перестал быть понятным. При выводе она
показывает строку и столбец, что могло стоять на этом месте, и саму строку с
указателем под ней:

```rust
match parse_lino("ci_gate x\nstage: rust: nextest\n") {
    Ok(parsed) => println!("Распарсено: {}", parsed),
    Err(error) => eprintln!("{}", error),
}
```

```text
Syntax error at line 2, column 12: expected "(", a reference or end of line, found ":"
2 | stage: rust: nextest
  |            ^
```

Та же позиция доступна в виде полей — для вызывающего кода, который сообщает об
ошибках сам, а не печатает их:

```rust
use links_notation::{parse_lino, ParseError};

if let Err(ParseError::SyntaxError(error)) = parse_lino("a: b: c") {
    println!("{}:{} (байтовое смещение {})", error.line, error.column, error.offset);
    println!("ожидалось {:?}, найдено {:?}", error.expected, error.found);
}
```

`ParseError::NestingTooDeep` возвращается для связей, вложенных глубже
`ParserConfig::max_depth`, на той группе или строке, которая на один уровень
глубже допустимого. Парсер уходит в рекурсию на каждом уровне, поэтому именно
ограничение превращает документ, который переполнил бы стек и аварийно завершил
процесс, в ошибку:

```text
Nesting too deep at line 1, column 65: nesting depth exceeds the maximum of 64
```

`ParseError::EmptyInput` возвращается для пустого ввода или ввода только из
пробелов. `cargo run --example parse_error_positions` печатает то, что сообщают
несколько сломанных документов.
