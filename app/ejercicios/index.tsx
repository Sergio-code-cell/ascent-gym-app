import { router, Stack } from 'expo-router';
import { BotonCrear } from '@/components/boton-crear';
import { ListaEjercicios } from '@/components/lista-ejercicios';

export default function Ejercicios() {
  return (
    <>
      <Stack.Screen options={{ headerRight: () => <BotonCrear /> }} />
      <ListaEjercicios
        onPulsar={(e) => router.push({ pathname: '/ejercicios/[id]', params: { id: e.id } })}
      />
    </>
  );
}
