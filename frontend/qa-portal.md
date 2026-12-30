# Revisión visual de QA en pruebas

Abre una de las rutas indicadas con el único parámetro `?qa=send`, sin fragmentos. Pulsa **Solicitar cambio**, elige un elemento o señala un punto y confirma para abrir el formulario privado de ZooLanding QA. El portal comprueba el acceso antes de aceptar el reporte. La sesión de la aplicación sigue siendo independiente.

El catálogo local en `src/app/qa/pages.json` define los alias permitidos. Cada elemento lleva su atributo `data-qa-target`. El enlace contiene el proyecto, la página, el elemento, la anchura y, al señalar, las coordenadas relativas y dimensiones del punto de referencia. Los datos del usuario y del formulario permanecen en la aplicación. El visor se retira al navegar.

Para actualizar la integración, revisa juntos los dos archivos de `src/app/qa/vendor/qa` con el [SDK de ZooLanding QA](https://github.com/LynxPardelle/zoolanding-qa/tree/testing/sdk) y comprueba que el catálogo corresponde a los alias registrados en el portal. La prueba de navegador usa datos ficticios e intercepta todas las solicitudes.

En la compilación optimizada de TEST para [Despensa Lista](https://test.despensalista.lynxpardelle.com/?qa=send) están disponibles `/`, `/planes` y `/pantry`. Para entrar en la despensa se necesita una sesión válida. El flujo habitual de **Reportar un problema** sigue disponible sin el parámetro o fuera de estas rutas.

Desde `frontend/` ejecuta `npm run build`, `node scripts/qa-portal-probe.mjs` y `node scripts/qa-portal-probe.mjs --webkit`.
