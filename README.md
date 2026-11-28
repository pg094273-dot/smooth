# Smooth Criminal: Arcade Beat

Videojuego arcade retro de 8 niveles inspirado en la estética *Smooth Criminal*, con combate beat 'em up clásico, lanzamiento boomerang del sombrero fedora, mecánicas de baile únicas por cada jefe, evento cinemático musical final contra **El Toro Infernal** y **El Asesino Sombrío**, soporte nativo para mandos Bluetooth y configuración completa como **PWA (Progressive Web App)** para iPhone y dispositivos móviles.

## Características principales

- **8 Niveles Urbanos y Clásicos**: Desde el *Club 30's* y el *Callejón de Medianoche* hasta el *Cementerio Thriller*, *Metro Subterráneo*, *Teatro de la Ópera*, *Casino Dorado*, *Mansión Gótica* y la *Catedral del Eclipse*.
- **Enemigos**: Oleadas alternadas y combinadas de **Zombies** y **Gánsteres** armados.
- **Estilo Smooth Criminal**: Traje blanco a rayas diplomáticas, camisa azul, corbata blanca, sombrero fedora blanco con cinta negra, zapato bicolor y animaciones características (Moonwalk, inclinación antigravedad de 45°, giros y poses).
- **Combate con Sombrero**: Lanza el sombrero fedora como arma boomerang capaz de atravesar enemigos y rebotar en mecánicas de jefe.
- **Mecánica de Baile Única en cada Jefe (Niveles 1–8)**:
  1. **Nivel 1 (Don Fedora)**: Inclinación antigravedad de 45° al ritmo para devolver ráfagas.
  2. **Nivel 2 (Capo Scarface)**: Moonwalk eléctrico sobre baldosas iluminadas para romper su escudo.
  3. **Nivel 3 (Señor Zombie)**: Coreografía *Thriller* de 4 direcciones al ritmo para hipnotizar a la horda.
  4. **Nivel 4 (Barón del Raíl)**: Giro ciclón rítmico para reflejar orbes eléctricos del metro.
  5. **Nivel 5 (Maestro Fantasma)**: Pose congelada dentro del foco dorado del teatro al compás.
  6. **Nivel 6 (Reina Viper)**: Lanzamiento de sombrero rítmico con rebote en espejos del casino.
  7. **Nivel 7 (Conde Nosferatu)**: Secuencia de baldosas luminosas en la mansión gótica.
  8. **Nivel 8 (Doble Jefe Final — El Toro Infernal & El Asesino Sombrío)**: Combate simultáneo contra dos monstruos que culmina en un **Evento Cinemático Musical de Alto Impacto**.
- **Soporte para Mandos Bluetooth (Gamepad API)**: Compatible con PS4 DualShock, PS5 DualSense, Xbox Wireless, Backbone One, 8BitDo y mandos MFi en iPhone, iPad y escritorio.
- **PWA Instalable en iPhone + Offline**: Incluye `vite-plugin-pwa`, Service Worker con caché offline, iconos `192x192`, `512x512`, `maskable` y `apple-touch-icon.png` (`180x180`).

## Controles

| Acción | Teclado | Mando Bluetooth | Táctil (iPhone) |
| :--- | :--- | :--- | :--- |
| Moverse | `Flechas` / `WASD` | Stick izquierdo / Cruceta | D-Pad virtual |
| Golpe / Combo | `Z` o `J` | `Cuadrado` / `X` | Botón **GOLPE** |
| Lanzar Sombrero | `X` o `K` | `Círculo` / `B` | Botón **SOMBRERO** |
| Inclinación 45° / Moonwalk | `C` o `L` | `L1` / `R1` / `A` | Botón **45° LEAN** |
| Giro / Pose / Baile | `Espacio` o `U` | `Triángulo` / `Y` | Botón **BAILE** |
| Pausa | `Enter` / `Esc` | `Options` / `Start` | Botón Pausa |

## Cómo subir a GitHub y desplegar en GitHub Pages

Este proyecto usa React + TypeScript + Vite, por lo que **GitHub Pages no puede servir directamente la rama `main` sin compilar** (si eliges *Deploy from a branch → main*, verás el README o una página en blanco).

Ya se incluye el flujo automático `.github/workflows/deploy.yml`:

1. Sube todo el proyecto (incluida la carpeta `.github/workflows/deploy.yml`) a tu repositorio en GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: Smooth Criminal Arcade Beat PWA"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git push -u origin main
   ```
2. En tu repositorio de GitHub, ve a **Settings → Pages**.
3. En **Build and deployment → Source**, selecciona **GitHub Actions** (en lugar de *Deploy from a branch*).
4. En la pestaña **Actions**, espera ~1 minuto a que termine el workflow **Deploy to GitHub Pages** y abre el enlace generado (`https://TU_USUARIO.github.io/TU_REPOSITORIO/`).

## Cómo instalar en iPhone como App (PWA)

1. Abre la URL HTTPS desplegada en **Safari** desde tu iPhone.
2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba en la barra inferior).
3. Selecciona **Añadir a pantalla de inicio** (*Add to Home Screen*).
4. Abre el juego desde el icono en tu pantalla de inicio en modo pantalla completa independiente.
5. *(Opcional)* Conecta tu mando PS4, PS5 o Xbox por **Ajustes → Bluetooth** en iOS y pulsa cualquier botón dentro del juego para activarlo automáticamente.
