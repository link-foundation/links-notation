# Парсер Links Notation для Python

[![Версия PyPI](https://img.shields.io/pypi/v/links-notation.svg)](https://pypi.org/project/links-notation/)
[![Версии Python](https://img.shields.io/pypi/pyversions/links-notation.svg)](https://pypi.org/project/links-notation/)
[![Лицензия](https://img.shields.io/badge/license-Unlicense-blue.svg)](../LICENSE)

Реализация парсера Links Notation для Python.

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

```bash
pip install links-notation
```

## Быстрый старт

```python
from links_notation import Parser

parser = Parser()
links = parser.parse("defaults timeout-ms 60000")

# Обращение к распарсенным связям
for link in links:
    print(link)
```

## Использование

### Базовый парсинг

```python
from links_notation import Parser, format_links

parser = Parser()

# Парсинг простых связей
links = parser.parse("(папа: любит маму)")
print(links[0].id)  # 'папа'
print(len(links[0].values))  # 2

# Форматирование связей обратно в строку
output = format_links(links)
print(output)  # (папа: любит маму)
```

### Работа с объектами связей

```python
from links_notation import Link

# Создание связей программно
link = Link('родитель', [Link('ребенок1'), Link('ребенок2')])
print(str(link))  # (родитель: ребенок1 ребенок2)

# Доступ к свойствам связи
print(link.id)  # 'родитель'
print(link.values[0].id)  # 'ребенок1'

# Объединение связей
combined = link.combine(Link('другая'))
print(str(combined))  # ((родитель: ребенок1 ребенок2) другая)
```

### Синтаксис с отступами

```python
parser = Parser()

# Парсинг нотации с отступами
text = """3:
  папа
  любит
  маму"""

links = parser.parse(text)
# Результат: (3: папа любит маму)
```

### Как документ был записан (CST)

Парсер сохраняет, как была записана каждая ссылка. Кавычки не меняют ссылку:
`1` и `'1'` - одна и та же ссылка, поэтому сравнение, `str()`, `repr()` и
`format()` остаются прежними. Каждая разобранная связь хранит `raw_id` - ID в
точности так, как он записан, и `quote` - кавычку, в которую он заключён:

```python
from links_notation import Parser

[link] = Parser().parse("(t 1 '1')")
_, bare, quoted = link.values
bare == quoted                # True: это одна ссылка
(bare.raw_id, bare.quote)     # ('1', None)
(quoted.raw_id, quoted.quote) # ("'1'", "'")
link.format()                 # '(t 1 1)'
```

`raw_id` равен `None` у связей без ID, у связей, созданных в коде, и у связей,
построенных объединением путей по отступам. `Parser(syntax=False)` (режим AST)
не сохраняет его. `reference_quote(raw)` возвращает кавычку одной записанной
ссылки.

`parse_cst(input)` возвращает конкретное синтаксическое дерево без потерь:
каждый символ, включая комментарии, пустые строки, отступы, кавычки и
переводы строк, принадлежит ровно одному токену, поэтому исходный текст
всегда восстанавливается:

```python
cst = Parser().parse_cst("(t 1 '1') # note\n")
str(cst)  # "(t 1 '1') # note\n"
[(token.kind, token.text) for token in cst.tokens()]
# [('open_paren', '('), ('reference', 't'), ('whitespace', ' '), ...]
cst.to_s_expression()
# (document (line (group open_paren:"(" (line reference:"t" ...)
#   close_paren:")") whitespace:" " comment:"# note" newline:"\n"))
```

Узел `document` содержит узлы `line`; строка содержит свои токены вместе с
переводом строки; узел `group` содержит `(`, строки внутри и `)`. Токены
ссылок хранят `value` (что означает ссылка) и `quote`. `parse_cst` сначала
разбирает документ, поэтому отклоняет то, что отклоняет `parse`, а также
несбалансированные скобки. Подробности - в
[разборе issue 364](../docs/case-studies/issue-364/README.md).

### Потоковый разбор

`StreamParser` принимает произвольные порции данных и выдаёт только завершённые
связи верхнего уровня. Установите `collect=False`, чтобы callback или генератор
работал с ограниченной памятью.

```python
from links_notation import StreamParser, parse_chunks

stream = StreamParser(on_link=print, collect=False)
stream.write("профиль:\n  имя Ада\n")
stream.finish("следующая связь")

for link in parse_chunks(["одна свя", "зь\nвторая связь"]):
    print(link)
```

`parse_async_chunks` предоставляет асинхронный генератор. Также доступны
`position`, `drain()`, `reset()` и ограничение размера буфера.

### Проверка типов

Пакет содержит маркер `py.typed` по
[PEP 561](https://peps.python.org/pep-0561/), поэтому mypy, Pyright и другие
анализаторы типов используют его встроенные аннотации, а не сообщают
`import-untyped`:

```python
from links_notation import Link, Parser

links: list[Link] = Parser().parse("defaults timeout-ms 60000")
```

Состояние типизации: все публичные функции, методы и классы аннотированы, CI
проверяет пакет с помощью mypy (`--disallow-untyped-defs`,
`--disallow-incomplete-defs`, `--no-implicit-reexport`; см. `[tool.mypy]` в
`pyproject.toml`) и запускает `mypy --strict` для потребителя установленного
wheel. Два места намеренно типизированы свободнее: внутренние узлы дерева
разбора в парсере — обычные `Dict`, а `Link.needs_parentheses` возвращает сам
аргумент (`None` или `""`), если он ложен, поэтому его тип —
`Union[bool, str, None]`.

## Справочник API

### Parser

Основной класс парсера для Links Notation.

- `__init__(max_input_size: int = 10 * 1024 * 1024, max_depth: int = DEFAULT_MAX_DEPTH, comments: bool = True, syntax: bool = True)`:
  создать парсер; при `comments=False` `#` — обычный символ, а не начало
  комментария; при `syntax=False` (режим AST) у разобранных связей `raw_id` и
  `quote` равны `None`
- `parse(input_text: str) -> List[Link]`: Парсинг текста Links Notation в
  объекты Link; выбрасывает `ParseError`, если текст не удалось разобрать или
  связи в нем вложены глубже `max_depth`
- `parse_cst(input_text: str) -> CstNode`: конкретное синтаксическое дерево без
  потерь; `str()` от него равен входному тексту
- `DEFAULT_MAX_DEPTH`: значение `max_depth` по умолчанию, 64, одинаковое во всех
  реализациях

`max_depth` — насколько глубоко могут вкладываться связи (по умолчанию 64).
Каждая группа в скобках и каждый уровень отступа — это один уровень, а строки
документа находятся на уровне 0, поэтому при `max_depth=1` `(a)` принимается,
а `((a))`, `(a (b))` и группа на строке с отступом отклоняются. Документ с более
глубокой вложенностью отклоняется с `ParseError`, а не разбирается рекурсивно,
пока не будет достигнут предел рекурсии Python.

### ParseError

Выбрасывается при ошибке разбора. Когда связи в документе вложены глубже
`max_depth`, указывает на группу или строку, которая на уровень глубже
допустимого:

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

- `max_depth`: наибольшая допустимая глубина вложенности, если документ вложен
  глубже; `None` для любой другой ошибки
- `line`, `column`: где начинается группа или строка, считая с 1
- `offset`: та же позиция как смещение в символах от начала документа
- `line_text`: строка с ошибкой в том виде, в каком она написана

`StreamParser` сообщает о той же ошибке через `StreamParseError`, у которого
`error` — это `ParseError`, а `line`, `column` и `offset` отсчитываются от
начала потока.

### Link

Представляет связь в Links Notation.

- `__init__(id: Optional[str] = None, values: Optional[List[Link]] = None)`
- `format(less_parentheses: bool = False) -> str`: Форматирование в строку
- `simplify() -> Link`: Упрощение структуры связи
- `combine(other: Link) -> Link`: Объединение с другой связью
- `raw_id`: ID в точности так, как он записан в разобранном документе, или
  `None`; не учитывается в `==`, `str()`, `repr()` и `format()`
- `quote`: `'`, `"` или `` ` ``, если `raw_id` записан в кавычках, иначе `None`

### format_links

Форматирование списка связей в Links Notation.

- `format_links(links: List[Link], less_parentheses: bool = False) -> str`

### quote_reference и needs_quoting

- `quote_reference(reference: Optional[str]) -> str`: одна ссылка, записанная
  так, чтобы парсер прочитал её обратно ровно как этот текст; то же, что
  `Link.escape_reference`
- `needs_quoting(reference: str) -> bool`: меняет ли `quote_reference` текст;
  для всего, кроме строки, бросает `TypeError`

## Примеры

### Дуплеты (2-кортежи)

```python
parser = Parser()
text = """
папа (любитМаму: любит маму)
сын любитМаму
дочь любитМаму
"""
links = parser.parse(text)
```

### Триплеты (3-кортежи)

```python
text = """
папа имеет машину
мама имеет дом
(папа и мама) счастливы
"""
links = parser.parse(text)
```

### Ссылки в кавычках

```python
# Ссылки со специальными символами требуют кавычек
text = '("есть пробел": "значение с: двоеточием")'
links = parser.parse(text)
```

Двоеточие вне кавычек отделяет идентификатор от значений. `(owl:Class)`
читается как `(owl: Class)`. Ссылку с двоеточием нужно взять в кавычки,
например `'owl:Class'`, `'12:30'`, `'std::string'` или `'https://example.com/a#b'`.

Чётное число кавычек подряд (`""`, `''`, ...), за которым до конца строки идут
только пробельные символы, — это пустая ссылка, поэтому `a ""` никогда не
захватывает следующие строки.

`quote_reference(text)` записывает одну ссылку так, чтобы парсер прочитал её
обратно ровно как `text` (это `Link.escape_reference` под другим именем), а
`needs_quoting(text)` сообщает, меняет ли это текст. Обе функции осторожны:
двоеточия, пробельные символы, скобки, кавычки и `#` в начале по-прежнему
берутся в кавычки.

```python
from links_notation import needs_quoting, quote_reference

quote_reference("plain")    # 'plain'
quote_reference("12:30")    # "'12:30'"
quote_reference("")         # '~1{}'
needs_quoting("#release")   # True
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

```python
text = """value (
  id "1"
  label "one"
)"""
print(format_links(parser.parse(text)))
# (value ((id 1) (label one)))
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
отступа, `#` всегда открывает комментарий. Дальше в строке он открывает его
только тогда, когда за ним идёт пробел, табуляция, перенос строки, `(`, `)`,
`:` или конец документа, поэтому значение никогда не теряется: `tag #release` —
это связь из `tag` и `#release`, а в `a: b # why` и `a: b #` есть комментарий.

Форматтер соблюдает то же правило с другой стороны: ссылка, начинающаяся с `#`,
записывается в кавычках (`'#tag'`), поэтому написанный им документ читается
обратно как он сам.

Комментарии включены по умолчанию, а парсеру можно велеть снова читать `#` как
обычный символ - для документов, написанных до появления комментариев:

```python
document = "# машины, на которые идёт выкладка\ndeploy staging # пока только staging\n"
print(format_links(Parser().parse(document)))  # (deploy staging)

print(format_links(Parser(comments=False).parse("# a b\n")))  # (# a b)
```

## Разработка

### Запуск тестов

```bash
# Установка зависимостей для разработки
pip install pytest

# Запуск тестов
pytest
```

### Сборка

```bash
pip install build
python -m build
```

## Лицензия

Этот проект выпущен в общественное достояние под лицензией [Unlicense](../LICENSE).

## Ссылки

- [Главный репозиторий](https://github.com/link-foundation/links-notation)
- [Пакет PyPI](https://pypi.org/project/links-notation/)
- [Документация](https://link-foundation.github.io/links-notation/)
