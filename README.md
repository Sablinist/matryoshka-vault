# Matryoshka Vault / «Фразомер»

Android pet-project на React Native и Expo: полезный генератор фраз и трекер настроения скрывает два изолированных уровня заметок, приватную галерею и зашифрованные резервные копии.

> Это учебный privacy-проект, а не обещание абсолютной анонимности. Скрытые жесты дают маскировку; реальная защита строится на Android sandbox, SQLCipher, Android Keystore и `FLAG_SECURE`.

## Что уже реализовано

- фасад «Фразомер» с генератором и историей настроения;
- секретная последовательность: три быстрых нажатия по заголовку и удержание основной кнопки две секунды;
- PIN-экран с ограничением попыток;
- полноценные decoy-заметки в отдельной SQLite-базе;
- gateway через комментарий заметки «Цитата дня»;
- приватные заметки в SQLCipher-базе;
- импорт фото и видео во внутреннее app-specific хранилище;
- просмотр приватной галереи;
- ZIP backup, AES-256-CBC, PBKDF2-SHA256 и HMAC-SHA256;
- импорт `.dat` с проверкой формата до замены данных и rollback медиа при ошибке;
- `FLAG_SECURE` в PIN/decoy/vault через `expo-screen-capture`;
- автоматический возврат на фасад при сворачивании;
- Android config plugin: `excludeFromRecents`, `allowBackup=false`, `usesCleartextTraffic=false`.

## Demo-доступ

1. На фасаде трижды быстро нажать «Фразомер».
2. В течение пяти секунд удерживать «Новая фраза» две секунды.
3. PIN: `1111`.
4. Открыть «Цитата дня» и в поле комментария ввести demo-фразу из технического задания.

В реальном приложении PIN и gateway-фраза должны задаваться пользователем при первом запуске. В исходниках хранятся только SHA-256 demo-verifier'ы.

## Архитектура

```text
App
└── AccessProvider (facade → pin → decoy → vault)
    ├── FacadeScreen
    ├── PinScreen
    ├── DecoyNotesScreen ── decoy.db
    └── VaultScreen
        ├── PrivateNotesPanel ── vault.db / SQLCipher
        ├── GalleryPanel ─────── internal/vault/media
        └── BackupPanel ──────── ZIP → AES-256 → .dat
```

Секретные экраны не являются внешними routes: открыть их deep link'ом нельзя. Vault-соединение создаётся только после gateway-проверки и закрывается при блокировке.

## Запуск

Требуется Node.js 22+ и pnpm.

```bash
pnpm install
pnpm run typecheck
pnpm test
pnpm prebuild
pnpm android
```

Для проверки SQLCipher и Android Manifest нужен development/release build. Expo Go подходит только для просмотра части JavaScript-интерфейса и не содержит собранной конфигурации SQLCipher.

## Формат backup

Внутри зашифрованного envelope находятся:

```text
manifest.json
media/<random-id>.<ext>
```

Ключи шифрования и аутентификации выводятся из backup-пароля через PBKDF2-SHA256. ZIP шифруется AES-256-CBC, затем защищается HMAC-SHA256 по схеме encrypt-then-MAC. Случайные salt и IV создаются `expo-crypto`.

Из-за работы JSZip и CryptoJS в памяти текущая версия ограничивает экспорт 50 МБ. Для больших видео нужен будущий native streaming exporter.

## Границы защиты

- приватные медиа лежат во внутреннем каталоге приложения и не добавляются в Android MediaStore;
- Android sandbox не защищает от владельца устройства с root-доступом;
- `FLAG_SECURE` запрещает обычные скриншоты и скрывает preview, но не может защитить скомпрометированную ОС;
- CryptoJS больше активно не развивается; он сохранён здесь для совместимости с форматом задания. Production-версия должна перейти на поддерживаемую native/AEAD реализацию;
- публичная demo-фраза не является настоящим секретом;
- backup-пароль нигде не сохраняется и не восстанавливается.

## Планы

- first-run настройка PIN и gateway-фразы;
- шифрование каждого медиафайла в покое;
- нативный потоковый ZIP/AES exporter;
- biometric unlock как опция;
- Maestro E2E-тесты на физическом Android-устройстве;
- отдельные release-иконка и splash screen.

## Лицензия

MIT — см. [LICENSE](./LICENSE).
