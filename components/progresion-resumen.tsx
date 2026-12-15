import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AvisoProgresion, textoAviso } from '@/components/aviso-progresion';
import { useAjustesProgresion } from '@/lib/ajustes';
import { mayuscula } from '@/lib/ejercicios';
import { CONSEJO_ESTANCAMIENTO, textoEstancamiento, textoSubida } from '@/lib/progresion';
import { avisosDeEjercicios, type AvisosConNombre, type EjercicioParaAvisos } from '@/lib/progresion-db';
import { colors, spacing } from '@/lib/theme';

// En el resumen de un entreno: avisos de estancamiento y de subida de peso de los ejercicios que has hecho.
// Si no hay nada que avisar (o los avisos están desactivados) no se ve nada.
export function ProgresionResumen({ ejercicios }: { ejercicios: EjercicioParaAvisos[] }) {
  const ajustes = useAjustesProgresion();
  const [avisos, setAvisos] = useState<AvisosConNombre[]>([]);
  const clave = ejercicios.map((e) => `${e.exercise_id}:${e.equipamiento ?? ''}`).join('|');

  useEffect(() => {
    let vigente = true;
    avisosDeEjercicios(ejercicios, ajustes, new Date())
      .then((lista) => vigente && setAvisos(lista))
      .catch((e) => {
        // Es un extra: si falla no se molesta al usuario, pero queda en la consola.
        console.warn('No se pudieron calcular los avisos de progresión', e);
        if (vigente) setAvisos([]);
      });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, ajustes.avisos, ajustes.repsTecho]);

  if (avisos.length === 0) return null;

  const hayEstancamiento = avisos.some((a) => a.estancamiento);
  return (
    <View style={s.contenedor}>
      <Text style={s.cabecera}>Progresión</Text>
      {avisos.map((a) => (
        <View key={a.exercise_id} style={{ gap: spacing.sm }}>
          <Text style={s.nombre}>{mayuscula(a.nombre)}</Text>
          {a.subida && (
            <AvisoProgresion tipo="subida" titulo="Próxima vez, sube peso">
              <Text style={textoAviso.normal}>{textoSubida(a.subida)}</Text>
            </AvisoProgresion>
          )}
          {a.estancamiento && (
            <AvisoProgresion tipo="estancamiento" titulo="Estancado">
              <Text style={textoAviso.normal}>{textoEstancamiento(a.estancamiento)}</Text>
            </AvisoProgresion>
          )}
        </View>
      ))}
      {hayEstancamiento && <Text style={textoAviso.apagado}>{CONSEJO_ESTANCAMIENTO}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: { gap: spacing.md },
  cabecera: { color: colors.text, fontSize: 17, fontWeight: '800' },
  nombre: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
