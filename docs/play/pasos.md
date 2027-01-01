# Pasos para publicar en Google Play

La clave de subida demuestra que las versiones las manda fdnk. No va en el repositorio ni se comparte con nadie.

## 1. Crear la clave de subida

En PowerShell, una sola vez. Pide una contraseña: usar una larga, generada por el gestor de contraseñas.

```powershell
keytool -genkeypair -v -keystore "$HOME\voz-subida.jks" -storetype PKCS12 -alias subida -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=fdnk.dev"
```

## 2. Respaldarla

- Guardar la contraseña y el alias (`subida`) en el gestor de contraseñas.
- Copiar `voz-subida.jks` en dos lugares fuera de esta PC, por ejemplo un pendrive y el gestor de contraseñas.
- Comprobar que una copia abre: `keytool -list -keystore RUTA-DE-LA-COPIA`

Si se pierde, se puede pedir otra: Play Console > Firma de apps de Google Play > Solicitar restablecimiento de la clave de subida.

## 3. Cargarla en GitHub

El primer comando manda el archivo. Los otros dos preguntan el valor: la contraseña y `subida`.

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\voz-subida.jks")) | gh secret set VOZ_CLAVE_BASE64 -R fdnk/voz
```

```powershell
gh secret set VOZ_CLAVE_CONTRASENA -R fdnk/voz
```

```powershell
gh secret set VOZ_CLAVE_ALIAS -R fdnk/voz
```

Después, en GitHub > Actions > Android > Run workflow. El AAB firmado queda como `voz-play-aab`. Mientras falten los secretos, la tarea `play` falla a propósito; las demás siguen andando.

## 4. Activar Play App Signing

1. Crear la cuenta de desarrollador, pagar el registro y verificar la identidad.
2. Crear la app: nombre Voz, idioma español, aplicación, gratuita.
3. Al crear la primera versión, dejar la opción que viene elegida: Google genera y guarda la clave de la app. La nuestra queda sólo como clave de subida.
4. Subir `app-release.aab` y revisar en Firma de apps que las dos claves sean distintas.

`dev.fdnk.voz` no se puede cambiar después de la primera subida.

## 5. Publicar las páginas de privacidad

Play las revisa, así que tienen que estar en línea antes de mandar la app. Antes, completar `[NOMBRE]` y `[CORREO]` en `web/public/privacidad/index.html` y `web/public/privacy/index.html`, y actualizar la fecha. El nombre tiene que coincidir con el de la cuenta de Play. Ver «Publicar la web» en [desarrollo.md](../desarrollo.md#publicar-la-web).

## 6. Completar Play Console

- Textos e imágenes: [ficha.md](ficha.md).
- Servicios, datos y video: [declaraciones.md](declaraciones.md).
- Las cuentas personales nuevas necesitan una prueba cerrada con 12 personas durante 14 días seguidos antes de pedir el acceso a producción.

Quien tenga la versión de prueba de GitHub tiene que desinstalarla para poner la de Play, porque cambia la firma. Pierde el historial; los videos guardados quedan.

## 7. Al lanzar

El AAB ya sale con la versión 1.0 desde la prueba cerrada, así Play permite pasar esa misma versión a producción. El día del lanzamiento:

- [ ] Sacar `X-Robots-Tag: noindex` de `web/public/_headers` y publicar la web.
- [ ] En `android/app/build.gradle.kts`, pasar los APK de GitHub de `0.1.N` a `1.0.N`, y actualizar `Version 0.1.` en `pruebas/ingles.sh`.
- [ ] En el README, cambiar «En desarrollo» y el enlace de prueba por el de Google Play.

La versión 1.0 no tiene donaciones ni enlaces de pago. Tampoco puede haberlos en fdnk.dev ni en GitHub mientras la app enlace a esas páginas.
