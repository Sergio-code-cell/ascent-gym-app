import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Filtro } from '@/components/filtro';
import { Boton, Campo } from '@/components/ui';
import { avisar } from '@/lib/avisos';
import { guardarEjercicio, mayuscula, obtenerEjercicio, TIPOS_EJERCICIO, useCatalogo, type TipoEjercicio } from '@/lib/ejercicios';
import { colors, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

function valoresUnicos(valores: (string | null)[]) {
  return [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'es'));
}

// Sin id crea un ejercicio nuevo; con id edita uno tuyo.
export default function FormularioEjercicio() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { lista } = useCatalogo();
  const [nombre, setNombre] = useState('');
  const [musculo, setMusculo] = useState<string | null>(null);
  const [secundarios, setSecundarios] = useState<string[]>([]);
  const [equipo, setEquipo] = useState<string | null>(null);
  const [instrucciones, setInstrucciones] = useState('');
  const [tipo, setTipo] = useState<TipoEjercicio>('peso_reps');
  const [cargando, setCargando] = useState(!!id);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!id) return;
    obtenerEjercicio(id)
      .then((e) => {
        setNombre(e.nombre);
        setMusculo(e.musculo_principal);
        setSecundarios(e.musculos_secundarios);
        setEquipo(e.equipamiento);
        setInstrucciones(e.instrucciones ?? '');
        setTipo(e.tipo);
        setCargando(false);
      })
      .catch((e) => {
        avisar('No se pudo cargar el ejercicio', mensajeError(e));
        router.back();
      });
  }, [id]);

  // Las opciones salen de los valores que ya hay en el catálogo.
  const musculos = valoresUnicos(lista.map((e) => e.musculo_principal));
  const equipos = valoresUnicos(lista.map((e) => e.equipamiento));

  function alternar(valor: string) {
    setSecundarios((actuales) =>
      actuales.includes(valor) ? actuales.filter((m) => m !== valor) : [...actuales, valor]
    );
  }

  async function guardar() {
    if (!nombre.trim() || !musculo) {
      avisar('Faltan datos', 'Pon un nombre y elige el músculo principal.');
      return;
    }
    setGuardando(true);
    try {
      await guardarEjercicio(
        {
          nombre: nombre.trim(),
          musculo_principal: musculo,
          musculos_secundarios: secundarios.filter((m) => m !== musculo),
          equipamiento: equipo,
          instrucciones: instrucciones.trim() || null,
          tipo,
        },
        id
      );
      router.back();
    } catch (e: any) {
      avisar('No se pudo guardar', mensajeError(e));
      setGuardando(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.pantalla}>
      <Stack.Screen options={{ title: id ? 'Editar ejercicio' : 'Nuevo ejercicio' }} />
      {cargando ? (
        <ActivityIndicator color={colors.text} style={{ marginTop: spacing.xxl }} />
      ) : (
        <ScrollView
          contentContainerStyle={s.contenido}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} placeholder="Press inclinado en máquina" />

          <View style={s.grupo}>
            <Text style={s.etiqueta}>Cómo se registra</Text>
            <View style={s.etiquetas}>
              {TIPOS_EJERCICIO.map((t) => (
                <Pressable key={t.valor} onPress={() => setTipo(t.valor)} style={[s.chip, tipo === t.valor && s.chipActivo]}>
                  <Text style={[s.chipTexto, tipo === t.valor && { color: colors.bg }]}>{t.texto}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={s.grupo}>
            <Text style={s.etiqueta}>Músculo principal</Text>
            <View style={s.fila}>
              <Filtro titulo="Elegir músculo" opciones={musculos} valor={musculo} onCambio={setMusculo} textoNinguno={null} />
            </View>
          </View>

          <View style={s.grupo}>
            <Text style={s.etiqueta}>Equipamiento</Text>
            <View style={s.fila}>
              <Filtro titulo="Sin equipamiento" opciones={equipos} valor={equipo} onCambio={setEquipo} textoNinguno="Sin equipamiento" />
            </View>
          </View>

          <View style={s.grupo}>
            <Text style={s.etiqueta}>Músculos secundarios</Text>
            <View style={s.etiquetas}>
              {musculos
                .filter((m) => m !== musculo)
                .map((m) => {
                  const activo = secundarios.includes(m);
                  return (
                    <Pressable key={m} onPress={() => alternar(m)} style={[s.chip, activo && s.chipActivo]}>
                      <Text style={[s.chipTexto, activo && { color: colors.bg }]}>{mayuscula(m)}</Text>
                    </Pressable>
                  );
                })}
            </View>
          </View>

          <Campo
            etiqueta="Instrucciones (opcional)"
            value={instrucciones}
            onChangeText={setInstrucciones}
            multiline
            style={s.instrucciones}
          />

          <Boton titulo="Guardar" onPress={guardar} cargando={guardando} />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg },
  contenido: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  grupo: { gap: spacing.xs },
  fila: { flexDirection: 'row' },
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  chipActivo: { backgroundColor: colors.silver, borderColor: colors.silver },
  chipTexto: { color: colors.text, fontSize: 14 },
  instrucciones: { height: 120, paddingTop: spacing.md, textAlignVertical: 'top' },
});
