import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { cargarPrivacidad, guardarPrivacidad } from '@/lib/amigos';
import { CATEGORIAS, type Categoria, type Privacidad } from '@/lib/amigos-util';
import { avisar } from '@/lib/avisos';
import { mensajeError } from '@/lib/errores';
import { colors, spacing } from '@/lib/theme';

// Qué categorías pueden ver tus amigos. A diferencia de los otros ajustes, esto se guarda en tu cuenta (no en el móvil),
// porque lo comprueba el servidor cuando un amigo mira tu perfil.
export function AjustesPrivacidad() {
  const [privacidad, setPrivacidad] = useState<Privacidad | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setPrivacidad(await cargarPrivacidad());
      setError(null);
    } catch (e: any) {
      setError(mensajeError(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  async function cambiar(categoria: Categoria, compartir: boolean) {
    if (!privacidad) return;
    const anterior = privacidad;
    setPrivacidad({ ...privacidad, [categoria]: compartir ? 'amigos' : 'privado' }); // se ve el cambio al momento
    try {
      await guardarPrivacidad(categoria, compartir ? 'amigos' : 'privado');
    } catch (e: any) {
      setPrivacidad(anterior);
      avisar('No se pudo guardar', mensajeError(e));
    }
  }

  return (
    <Tarjeta>
      <Text style={s.titulo}>Privacidad</Text>
      <Texto apagado>
        Qué pueden ver tus amigos. Solo ven algo las personas con las que has aceptado ser amigo; el resto no ve nada de esto.
      </Texto>
      {privacidad ? (
        CATEGORIAS.map((c) => (
          <View key={c.clave} style={s.fila}>
            <View style={{ flex: 1 }}>
              <Text style={s.etiqueta}>{c.titulo}</Text>
              <Text style={s.nota}>{c.descripcion}</Text>
            </View>
            <Switch
              value={privacidad[c.clave] === 'amigos'}
              onValueChange={(v) => cambiar(c.clave, v)}
              accessibilityLabel={`Mostrar ${c.titulo.toLowerCase()} a mis amigos`}
              trackColor={{ false: colors.surfaceAlt, true: colors.accent }}
            />
          </View>
        ))
      ) : error ? (
        <>
          <Texto apagado>{error}</Texto>
          <Boton titulo="Reintentar" variante="secundario" onPress={cargar} />
        </>
      ) : (
        <ActivityIndicator color={colors.text} />
      )}
      {privacidad && <Text style={s.nota}>Activado = tus amigos lo ven. Los cambios se aplican al momento.</Text>}
    </Tarjeta>
  );
}

const s = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  etiqueta: { color: colors.text, fontSize: 15, fontWeight: '700' },
  nota: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
});
