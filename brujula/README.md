# Brújula de amigos — prototipo web

Una página que muestra una flecha hacia otra persona del grupo y a qué distancia está.
Sirve para probar la experiencia mientras se arma el dispositivo con radio LoRa.

## Cómo usarla

1. Abrí la página en dos celulares (tiene que ser `https://`).
2. En uno tocá **Nueva** para generar un código de sala y después **Entrar**.
3. Tocá **Invitar** y mandale el link al otro celular (o que escriba el mismo código).
4. Aceptá los permisos de ubicación y, en iPhone, el de movimiento y orientación.
5. Sostené el celular horizontal: la flecha se pone verde cuando apuntás hacia la persona.

**Modo demo:** "Probar solo" crea un amigo virtual que se mueve a unos 150 m de tu posición.

## Cómo funciona

- `geo.js`: distancia (haversine) y rumbo entre dos coordenadas.
- `app.js`: GPS (`watchPosition`), brújula (`deviceorientationabsolute` en Android,
  `webkitCompassHeading` en iPhone), cifrado y conexión.
- Cada celular publica su posición cada 3 s en un broker MQTT público
  (`broker.hivemq.com`). El mensaje viaja cifrado con AES-GCM usando una clave derivada
  del código de sala (PBKDF2), así el servidor no ve las ubicaciones.
- Para pruebas se puede usar otro broker: `index.html?broker=ws://localhost:8883/mqtt`.

## Limitaciones de este prototipo

- Necesita internet (el dispositivo final usará radio LoRa, sin señal).
- El GPS del celular falla bajo techo.
- El broker público es gratuito y sin garantías: sirve solo para pruebas.
- El código de sala es la única protección: usá uno generado con **Nueva**.

## Publicarla

Son archivos estáticos: alcanza con subir esta carpeta a Netlify, Vercel o GitHub Pages.
