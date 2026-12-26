import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AvisoProgresion, textoAviso } from '@/components/aviso-progresion';
import { GraficaLinea } from '@/components/grafica-linea';
import { Segmentos } from '@/components/segmentos';
import { Tarjeta, Texto } from '@/components/ui';
import type { TipoEjercicio } from '@/lib/ejercicios';
import { metricasCorporal, metricasProgreso, numeroTexto, puntosProgreso, type SesionEjercicio } from '@/lib/estadisticas';
import { cargarHistorialEjercicio } from '@/lib/estadisticas-db';
import { useAjustesProgresion } from '@/lib/ajustes';
import { CONSEJO_ESTANCAMIENTO, avisosDeEjercicio, textoEstancamiento, textoSubida } from '@/lib/progresion';
import { colors, spacing } from '@/lib/theme';
import { esCorporal } from '@/lib/util-entreno';
import { mensajeError } from '@/lib/errores';

type Rango = '3m' | '1a' | 'todo';

const RANGOS: { valor: Rango; texto: string }[] = [
  { valor: '3m', texto: '3 meses' },
  { valor: '1a', texto: 'Año' },
  { valor: 'todo', texto: 'Todo' },
];

function desdeRango(rango: Rango) {
  const hoy = new Date();
  if (rango === '3m') return new Date(hoy.getFullYear(), hoy.getMonth() - 3, hoy.getDate());
  if (rango === '1a') return new Date(hoy.getFullYear() - 1, hoy.getMonth(), hoy.getDate());
  return undefined;
}

// "Tu progreso" en la ficha de un ejercicio: una gráfica con un punto por cada vez que lo has hecho.
export function ProgresoEjercicio({ exerciseId, tipo, equipamiento }: { exerciseId: string; tipo: TipoEjercicio; equipamiento: string | null }) {
  const [rango, setRango] = useState<Rango>('todo');
  const [sesiones, setSesiones] = useState<SesionEjercicio[] | null>(null);
  const corporal = tipo === 'peso_reps' && esCorporal(equipamiento);
  const metricas = useMemo(() => (corporal ? metricasCorporal(sesiones ?? []) : metricasProgreso(tipo)), [corporal, tipo, sesiones]);
  const [clave, setClave] = useState(metricas[0].clave);
  const [error, setError] = useState<string | null>(null);

  // Se actualiza al volver a la ficha (por ejemplo después de entrenar).
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      cargarHistorialEjercicio(exerciseId)
        .then((s) => {
          if (vigente) setSesiones(s);
        })
        .catch((e) => {
          if (vigente) setError(mensajeError(e));
        });
      return () => {
        vigente = false;
      };
    }, [exerciseId])
  );

  // Avisos de progresión (solo para ejercicios de peso y repeticiones).
  const ajustes = useAjustesProgresion();
  const avisos = useMemo(
    () => (tipo === 'peso_reps' && sesiones ? avisosDeEjercicio(sesiones, equipamiento, ajustes, new Date()) : null),
    [tipo, sesiones, equipamiento, ajustes]
  );

  const metrica = metricas.find((m) => m.clave === clave) ?? metricas[0];
  const todos = useMemo(() => (sesiones ? puntosProgreso(sesiones, metrica) : []), [sesiones, metrica]);
  const puntos = useMemo(() => (sesiones ? puntosProgreso(sesiones, metrica, desdeRango(rango)) : []), [sesiones, metrica, rango]);

  return (
    <>
      {avisos?.estancamiento && (
        <AvisoProgresion tipo="estancamiento" titulo="Estancado">
          <Text style={textoAviso.normal}>{textoEstancamiento(avisos.estancamiento)}</Text>
          <Text style={textoAviso.apagado}>{CONSEJO_ESTANCAMIENTO}</Text>
        </AvisoProgresion>
      )}
      {avisos?.subida && (
        <AvisoProgresion tipo="subida" titulo="Toca subir peso">
          <Text style={textoAviso.normal}>{textoSubida(avisos.subida)}</Text>
        </AvisoProgresion>
      )}
      <Tarjeta>
        <Text style={s.titulo}>Tu progreso</Text>
        {error ? (
          <Texto apagado>No se pudo cargar tu progreso. {error}</Texto>
        ) : !sesiones ? (
          <ActivityIndicator color={colors.text} />
        ) : todos.length === 0 ? (
          <Texto apagado>Todavía no has hecho este ejercicio. Cuando lo hagas, verás aquí tu evolución.</Texto>
        ) : (
          <>
            {metricas.length > 1 && (
              <Segmentos opciones={metricas.map((m) => ({ valor: m.clave, texto: m.texto }))} valor={metrica.clave} onCambio={setClave} />
            )}
            <Segmentos opciones={RANGOS} valor={rango} onCambio={setRango} />
            {puntos.length === 0 ? (
              <Texto apagado>No hay sesiones en este periodo.</Texto>
            ) : (
              <>
                <GraficaLinea puntos={puntos} unidad={metrica.unidad} />
                <View style={s.resumen}>
                  <View>
                    <Text style={s.etiqueta}>Mejor</Text>
                    <Text style={s.valor}>
                      {numeroTexto(Math.max(...puntos.map((p) => p.y)))} {metrica.unidad}
                    </Text>
                  </View>
                  <View>
                    <Text style={s.etiqueta}>Última vez</Text>
                    <Text style={s.valor}>
                      {numeroTexto(puntos[puntos.length - 1].y)} {metrica.unidad}
                    </Text>
                  </View>
                  <View>
                    <Text style={s.etiqueta}>Sesiones</Text>
                    <Text style={s.valor}>{puntos.length}</Text>
                  </View>
                </View>
              </>
            )}
          </>
        )}
      </Tarjeta>
    </>
  );
}

const s = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  resumen: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 16, fontWeight: '800' },
});
