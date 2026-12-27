// Colores y medidas de Ascent. Modo oscuro por defecto, a juego con el logo plateado.
export const colors = {
  bg: '#0E0E10', // fondo general
  surface: '#17171B', // tarjetas
  surfaceAlt: '#202026', // inputs, filas
  border: '#2A2A31',
  text: '#F2F2F4',
  textMuted: '#9A9AA3',
  silver: '#D9DADF', // color de marca (botón principal)
  silverDark: '#A9ABB3',
  accent: '#4C8DFF', // detalles, pestaña activa
  pr: '#F5B83D', // récord de peso (PR)
  rec: '#3DDC97', // récord de tonelaje (REC)
  danger: '#FF5A5F',
  dropset: '#9B7BFF', // tipo de serie: dropset
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

// En la web el botón de la derecha de la cabecera se queda pegado al borde; en el móvil ya lleva su margen.
export const margenCabecera = process.env.EXPO_OS === 'web' ? spacing.lg : 0;
