import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SelectorFecha } from '@/components/selector-fecha';
import { Boton, Campo, Tarjeta, Texto } from '@/components/ui';
import { CAMPOS, GRUPOS_CAMPOS, type Borrador, type CampoCuerpo, type ClaveCampo, type Registro } from '@/lib/cuerpo';
import { colors, spacing } from '@/lib/theme';

// "Brazo izquierdo (cm)" no cabe en media pantalla: "Brazo izq. (cm)".
const etiquetaCorta = (c: CampoCuerpo) => `${c.etiqueta.replace('izquierdo', 'izq.').replace('derecho', 'der.')} (${c.unidad})`;

// Lo que se ve al crear o editar un registro. Recibe todo ya preparado. (Así se puede probar sin conexión.)
export function FormularioCuerpo({
  borrador,
  onCambio,
  hoy,
  ocupada,
  fechasOcupadas,
  editando,
  guardando,
  onGuardar,
  onBorrar,
  onAbrirOtro,
}: {
  borrador: Borrador;
  onCambio: (b: Borrador) => void;
  hoy: string; // "2026-12-15"
  ocupada: Registro | null; // otro registro que ya usa la fecha elegida
  fechasOcupadas: ReadonlySet<string>;
  editando: boolean;
  guardando: boolean;
  onGuardar: () => void;
  onBorrar: () => void;
  onAbrirOtro: (id: string) => void;
}) {
  const poner = (clave: ClaveCampo, texto: string) => onCambio({ ...borrador, textos: { ...borrador.textos, [clave]: texto } });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
      <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ gap: spacing.xs }}>
          <Text style={s.etiqueta}>Fecha</Text>
          <SelectorFecha valor={borrador.fecha} onCambio={(fecha) => onCambio({ ...borrador, fecha })} max={hoy} marcadas={fechasOcupadas} />
        </View>

        {ocupada && (
          <Tarjeta>
            <Texto>Ya tienes un registro de este día. Cada día solo puede tener uno.</Texto>
            <Boton titulo="Abrir ese registro" variante="secundario" onPress={() => onAbrirOtro(ocupada.id)} />
          </Tarjeta>
        )}

        {GRUPOS_CAMPOS.map((grupo) => (
          <View key={grupo} style={{ gap: spacing.sm }}>
            <Text style={s.grupo}>{grupo}</Text>
            <View style={s.rejilla}>
              {CAMPOS.filter((c) => c.grupo === grupo).map((c) => (
                <View key={c.clave} style={s.mitad}>
                  <Campo
                    etiqueta={etiquetaCorta(c)}
                    value={borrador.textos[c.clave]}
                    onChangeText={(t) => poner(c.clave, t)}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    maxLength={6}
                    placeholder="—"
                  />
                </View>
              ))}
            </View>
          </View>
        ))}

        <Campo
          etiqueta="Notas (opcional)"
          value={borrador.notas}
          onChangeText={(notas) => onCambio({ ...borrador, notas })}
          multiline
          style={s.notas}
          placeholder="Por ejemplo: en ayunas"
        />

        <Boton titulo="Guardar" onPress={onGuardar} cargando={guardando} estilo={ocupada ? { opacity: 0.5 } : undefined} />
        {editando && <Boton titulo="Borrar registro" variante="peligro" onPress={onBorrar} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg },
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  grupo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  mitad: { width: '47.5%' },
  notas: { height: 80, paddingTop: spacing.md, textAlignVertical: 'top' },
});
