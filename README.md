# Оживи зимний город

Интерактивная новогодняя сайт-открытка для конкурса. Пользователь вращает игрушечный остров на 360 градусов, ищет детали и нажатием оживляет объекты города.

Планируемый стек: React, TypeScript, WebGL. Приложение пока не создано: подготовлено только окружение OpenSpec.

Полный план реализации, сценарий финального превращения и порядок создания изменений OpenSpec — в [planning/README.md](planning/README.md).

## Окружение

- Node.js 24 LTS (при настройке установлен 24.24.0; версия записана в `.nvmrc`).
- npm (при настройке установлен 11.21.3).
- OpenSpec CLI 2.4.1, установлен глобально.

```sh
node --version
npm --version
openspec --version
```

На macOS текущее окружение установлено через Homebrew и npm:

```sh
brew install node@24
brew link --force node@24
npm install --global @fission-ai/openspec@2.4.1
```

`.nvmrc` также позволяет выбрать версию через `nvm use`, если nvm уже установлен. Для текущей установки Homebrew nvm не требуется.

## Работа через OpenSpec

Конфигурация и контекст — `openspec/config.yaml`, принятые требования — `openspec/specs/`, предлагаемые изменения — `openspec/changes/`. Навыки Codex установлены глобально в `~/.agents/skills/` и доступны для всех проектов на этой машине.

В Codex можно явно вызвать `$openspec-explore` для обсуждения или `$openspec-propose` для подготовки предложения с артефактами. Реализацию через `$openspec-apply-change` запускать только после явного запроса пользователя.

```sh
openspec list --json
openspec list --specs --json
openspec schemas --json
openspec doctor
```

После изменения версии CLI инструкции проекта можно обновить командой `openspec update`.

Подключён полный набор: 12 workflow и основной навык `openspec` для навигации. Профиль `custom` и список workflow заданы в глобальной конфигурации CLI. Проектные копии навыков удалены штатной командой OpenSpec при переходе к глобальной установке.

| Навык | Назначение |
| --- | --- |
| `$openspec` | Навигация, настройка и помощь |
| `$openspec-explore` | Обсуждение и исследование идеи |
| `$openspec-propose` | Подготовка полного предложения |
| `$openspec-new-change` | Создание изменения для пошаговой подготовки |
| `$openspec-continue-change` | Подготовка следующего артефакта |
| `$openspec-ff-change` | Подготовка всех оставшихся артефактов |
| `$openspec-update-change` | Правка существующего плана |
| `$openspec-apply-change` | Реализация задач изменения |
| `$openspec-verify-change` | Проверка реализации по требованиям |
| `$openspec-sync-specs` | Перенос требований в основные спецификации |
| `$openspec-archive-change` | Архивирование завершённого изменения |
| `$openspec-bulk-archive-change` | Архивирование нескольких изменений |
| `$openspec-onboard` | Вводный сценарий работы с OpenSpec |

Чтобы восстановить полный набор на другой машине после установки CLI:

```sh
openspec config set workflows '["propose","explore","new","continue","apply","update","ff","sync","archive","bulk-archive","verify","onboard"]'
openspec config set profile custom
openspec init --tools codex --scope global --profile custom --no-animation
```

Установка навыков сама по себе не запускает ни один workflow. Ограничение на реализацию приложения продолжает действовать.

Изменения и спецификации пока не созданы. Согласованные семь секретов, финал, стек и остальные решения сохранены в `planning/README.md` для подготовки будущих предложений.
