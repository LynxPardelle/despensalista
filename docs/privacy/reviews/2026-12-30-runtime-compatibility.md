# Revisión técnica de privacidad de las dependencias

## Alcance

La actualización de Mongoose y del controlador de MongoDB requiere ajustar tres tipos en los adaptadores existentes. El recuento de integrantes sigue filtrando por hogar y tipo de membresía. La consulta de productos conserva los filtros de usuario, categoría y estado. El guardado de preferencias sigue comprobando el identificador del usuario, el estado activo y la ausencia o caducidad del bloqueo de eliminación de cuenta.

La actualización también cambia las dependencias de análisis de HTML, coincidencia de patrones y versiones, y las imágenes base de los contenedores. El cambio conserva los esquemas, las rutas y la configuración de almacenamiento. La integración del portal de QA se revisa por separado.

## Acceso, consentimiento y conservación

- Los datos que intervienen son los identificadores de usuario y hogar, las membresías, los filtros del catálogo, las preferencias y los metadatos de vigencia de cuenta. El cambio conserva los permisos de lectura, modificación, revocación y eliminación de cada operación. La validación de cupo permanece dentro de la sesión transaccional.
- La aplicación sigue mostrando las mismas acciones y confirmaciones. La actualización de dependencias es automática durante la compilación. Los usuarios conservan sus elecciones y no se solicita otro consentimiento ni se inicia una nueva recopilación.
- Rige el [aviso de privacidad vigente](../../../frontend/src/app/features/legal/privacy-page.component.ts). Los datos se conservan mientras la cuenta esté activa o sean necesarios para operar la aplicación. Desde Perfil se pueden exportar los datos y solicitar la eliminación de la cuenta con la confirmación correspondiente. El cambio mantiene los plazos y las reglas de eliminación.
- Se mantienen los servicios de identidad y almacenamiento configurados en cada ambiente. La nueva versión del controlador se conecta al motor ya configurado en las instalaciones MongoDB. Los registros públicos de paquetes e imágenes suministran dependencias para la compilación. Ningún proveedor adicional recibe datos del hogar.

## Riesgo y decisión

El riesgo de una regresión del controlador es que una consulta amplíe su alcance o que una preferencia se escriba durante la eliminación de una cuenta. Se mantienen los predicados y los límites transaccionales. La validación de compatibilidad utiliza datos sintéticos y réplicas locales desechables.

Se considera apta la implementación para pruebas de compatibilidad. Antes de promover la versión, comprobar las pruebas de repositorios, pertenencia a hogares y eliminación, las auditorías de dependencias y los escaneos de contenedores. Un fallo de estos controles bloquea la promoción. Si se detecta una regresión, restaurar el último artefacto verificado del mismo ambiente con el procedimiento de reversión y revisar el riesgo de las dependencias antes de reanudar el despliegue. Esta modificación no requiere migrar registros.
