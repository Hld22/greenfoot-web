# Java-Teil

- `greenfoot-core/`: übersetzte Klassen der originalen Greenfoot-Engine 3.7.1, ohne Desktop-Oberfläche. Quelltext: <https://github.com/k-pet-group/BlueJ-Greenfoot/tree/GREENFOOT-RELEASE-3.7.1>
- `adapters/src/greenfootweb/`: Anbindung an den Browser. Einstieg ist `Main.java`.
- `adapters/src/greenfoot/`, `adapters/src/javafx/`: geänderte oder ersetzte Klassen, sie haben Vorrang vor denen aus `greenfoot-core`.
- `lib/`: ASM 9.7.1

Bauen mit `npm run build:runtime`. Hintergründe stehen in [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).
