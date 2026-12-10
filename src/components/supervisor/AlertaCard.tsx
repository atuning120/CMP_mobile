import React from 'react';
import { Text, TouchableOpacity, View, useColorScheme } from 'react-native';
import {
  AlarmClockOff,
  AlertTriangle,
  BatteryLow,
  CheckCircle,
  Clock,
  CloudOff,
  CloudUpload,
  Layers,
  MapPin,
  MessageSquarePlus,
  Satellite,
  Timer,
  Wrench,
} from 'lucide-react-native';
import { darkTheme, lightTheme, ThemeColors } from '../../constants/theme';
import { faltaHorometroFinal, type Alerta, type AtencionAlerta } from '../../services/alertasService';
import { formatearDuracion, formatearFecha } from '../../utils/historialFechas';
import { styles } from './HistorialEventoCard.styles';
import { estilosAtencion } from './AlertaCard.styles';

interface Props {
  alerta: Alerta;
  // Abre el modal para atenderla o agregarle una nota
  onAtender?: (alerta: Alerta) => void;
  // Abre el modal para informar el horómetro de un turno que el sistema cerró sin él
  onRegularizar?: (alerta: Alerta) => void;
  // Quita una atención hecha sin señal que el servidor rechazó
  onDescartarPendiente?: (idOperacion: number) => void;
}

// Bajo una atención hecha sin señal: si espera la conexión o si el servidor la rechazó
const EstadoEnvio: React.FC<{ atencion: AtencionAlerta; theme: ThemeColors; onDescartar?: (idOperacion: number) => void }> = ({
  atencion,
  theme,
  onDescartar,
}) => {
  const { pendiente } = atencion;
  if (!pendiente) return null;
  if (!pendiente.error) {
    return (
      <View style={estilosAtencion.envio}>
        <CloudUpload size={12} color={theme.warning} />
        <Text style={[estilosAtencion.envioTexto, { color: theme.warningText }]}>Sin enviar · se enviará al recuperar la conexión</Text>
      </View>
    );
  }
  return (
    <View style={estilosAtencion.envio}>
      <CloudOff size={12} color={theme.danger} />
      <Text style={[estilosAtencion.envioTexto, { color: theme.dangerText }]}>No se pudo enviar: {pendiente.error}</Text>
      {!!onDescartar && (
        <Text style={[estilosAtencion.descartar, { color: theme.dangerText }]} onPress={() => onDescartar(pendiente.idOperacion)}>
          Descartar
        </Text>
      )}
    </View>
  );
};

const minutosEntre = (desde: string, hasta: string | null) =>
  ((hasta ? new Date(hasta).getTime() : Date.now()) - new Date(desde).getTime()) / 60000;

// "Mantención / Falla Mecánica Inesperada" -> "Falla Mecánica Inesperada": la categoría ya la dice el tipo de alerta
const nombreEstadoSinCategoria = (nombre: string) => nombre.replace(/^[^/]+\/\s*/, '');

// Con esto o menos la alerta de batería baja va en rojo: el GPS está por apagarse (igual que el panel web)
const BATERIA_CRITICA = 10;

// Lo que cambia según el tipo: icono, color, si sigue activa, la frase sobre quién y qué máquina, la etiqueta y el dato
// de abajo (inicio del turno o de la jornada, o el GPS)
interface Descripcion {
  Icono: typeof AlertTriangle;
  peligro: boolean;
  activa: boolean;
  frase: React.ReactNode;
  etiqueta: string;
  dato: { Icono: typeof AlertTriangle; texto: string } | null;
}

// GPS con batería baja: no tiene turno ni operador; sigue activa mientras no lo carguen o lo saquen de la máquina
const describirBateria = (alerta: Alerta, gps: NonNullable<Alerta['gps']>): Descripcion => {
  const activa = !gps.fin;
  const actual = gps.bateriaActual ?? gps.bateria;
  return {
    Icono: BatteryLow,
    peligro: activa && actual <= BATERIA_CRITICA,
    activa,
    frase: 'Batería baja en el GPS de ',
    etiqueta: activa
      ? `${actual} % · cárgalo antes de que se apague`
      : `Bajó a ${gps.bateria} % · terminó tras ${formatearDuracion(minutosEntre(alerta.fecha, gps.fin))}`,
    dato: { Icono: Satellite, texto: `GPS ${gps.imei}` },
  };
};

const describirTurno = (alerta: Alerta, turno: NonNullable<Alerta['turno']>): Descripcion => {
  const esCierreAutomatico = alerta.tipo === 'CIERRE_AUTOMATICO';
  const jornada = alerta.tipo === 'JORNADA_EXTENDIDA' ? (alerta.jornada ?? null) : null;
  // Mantención o falla que marcó el operador (en rojo en el mapa web)
  const detencion = alerta.tipo === 'MANTENCION' ? (alerta.detencion ?? null) : null;
  // Turno o jornada extendidos que siguen abiertos, o máquina que sigue detenida: las alertas que todavía requieren acción
  const activa = detencion ? turno.estado === 'EN_CURSO' && !detencion.fin : !esCierreAutomatico && turno.estado === 'EN_CURSO';
  const duracion = formatearDuracion(minutosEntre(turno.horaInicio, turno.horaTermino));
  const operador = <Text style={styles.actor}>{alerta.operador}</Text>;

  return {
    Icono: detencion ? Wrench : esCierreAutomatico ? AlarmClockOff : jornada ? Layers : AlertTriangle,
    peligro: esCierreAutomatico || !!detencion,
    activa,
    frase: detencion ? (
      <>
        {operador} reportó {nombreEstadoSinCategoria(detencion.estado)} en{' '}
      </>
    ) : esCierreAutomatico ? (
      <>Se cerró automáticamente el turno de {operador} en </>
    ) : jornada ? (
      <>
        {operador} {activa ? 'lleva más de 10 h' : 'superó las 10 h'} de jornada sumando turnos; ahora en{' '}
      </>
    ) : (
      <>
        {operador} {activa ? 'lleva más de 10 h' : 'superó las 10 h'} de turno en{' '}
      </>
    ),
    etiqueta: detencion
      ? `Detenida ${activa ? 'hace ' : ''}${formatearDuracion(minutosEntre(detencion.inicio, detencion.fin))}`
      : esCierreAutomatico
      ? `Cierre automático tras ${duracion} · posible olvido de cierre`
      : jornada
        ? `${formatearDuracion(jornada.horas * 60)} en ${jornada.turnos} turnos${activa ? ' y sigue trabajando' : ''}`
        : activa
        ? `Turno abierto hace ${duracion}`
        : `Turno de ${duracion}${turno.estado === 'CERRADO_AUTO' ? ' · se cerró automáticamente' : ''}`,
    dato: {
      Icono: Clock,
      texto: jornada ? `Jornada desde ${formatearFecha(jornada.inicio)}` : `Inicio ${formatearFecha(turno.horaInicio)}`,
    },
  };
};

// Una alerta que esta versión no sabe mostrar (de un Backend más nuevo): solo la máquina y la fecha
const describirOtra = (): Descripcion => ({
  Icono: AlertTriangle,
  peligro: false,
  activa: false,
  frase: 'Alerta en ',
  etiqueta: 'Revísala en el panel web',
  dato: null,
});

const describir = (alerta: Alerta): Descripcion =>
  alerta.tipo === 'BATERIA_BAJA' && alerta.gps
    ? describirBateria(alerta, alerta.gps)
    : alerta.turno
    ? describirTurno(alerta, alerta.turno)
    : describirOtra();

// Misma tarjeta que el historial: icono, quién y qué máquina, una etiqueta con el estado y los datos del turno
export const AlertaCard: React.FC<Props> = ({ alerta, onAtender, onRegularizar, onDescartarPendiente }) => {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? darkTheme : lightTheme;
  const { Icono, peligro, activa, frase, etiqueta, dato } = describir(alerta);
  const acento = peligro ? theme.danger : theme.warning;
  const ubicacion = [alerta.area, alerta.zona].filter(Boolean).join(' · ');
  // La primera atención es quién la atendió; las siguientes, notas posteriores
  const [atencion, ...notas] = alerta.atenciones ?? [];
  // No se ofrece de nuevo si ya hay una regularización hecha sin señal esperando en la cola
  const puedeRegularizar = faltaHorometroFinal(alerta) && !alerta.atenciones?.some((a) => a.pendiente?.regularizacion);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.glassSurface, borderColor: activa ? acento + '80' : theme.glassSurfaceBorder },
        colorScheme === 'dark' && styles.sinSombra,
      ]}
    >
      <View style={[styles.icono, { backgroundColor: acento + '1F' }]}>
        <Icono size={18} color={acento} />
      </View>

      <View style={styles.cuerpo}>
        <Text style={[styles.titulo, { color: theme.text }]}>
          {frase}
          <Text style={[styles.maquina, { color: acento }]}>{alerta.maquina.nombre}</Text>
        </Text>

        <View style={[styles.motivo, styles.motivoConIcono, { backgroundColor: acento + '14', borderColor: acento + '40' }]}>
          {alerta.tipo === 'BATERIA_BAJA' ? <BatteryLow size={12} color={acento} /> : <Timer size={12} color={acento} />}
          <Text style={[styles.motivoTexto, { color: acento }]}>{activa ? `Activa · ${etiqueta}` : etiqueta}</Text>
        </View>

        <View style={styles.metaFila}>
          {!!ubicacion && (
            <View style={styles.metaItem}>
              <MapPin size={12} color={theme.textTertiary} />
              <Text style={[styles.metaTexto, { color: theme.textSecondary }]} numberOfLines={1}>{ubicacion}</Text>
            </View>
          )}
          {!!dato && (
            <View style={styles.metaItem}>
              <dato.Icono size={12} color={theme.textTertiary} />
              <Text style={[styles.metaTexto, { color: theme.textSecondary }]}>{dato.texto}</Text>
            </View>
          )}
        </View>

        {!!atencion && (
          <View style={[estilosAtencion.registro, { backgroundColor: theme.cardAlt, borderLeftColor: theme.success }]}>
            <View style={estilosAtencion.fila}>
              <CheckCircle size={13} color={theme.success} />
              <Text style={[estilosAtencion.texto, { color: theme.text }]}>
                Atendida por <Text style={styles.actor}>{atencion.usuario}</Text> · {formatearFecha(atencion.fecha)}
              </Text>
            </View>
            {!!atencion.comentario && <Text style={[estilosAtencion.texto, { color: theme.text }]}>{atencion.comentario}</Text>}
            <EstadoEnvio atencion={atencion} theme={theme} onDescartar={onDescartarPendiente} />
            {notas.map((nota, i) => (
              <View key={i} style={[estilosAtencion.nota, { borderTopColor: theme.border }]}>
                <Text style={[estilosAtencion.autor, { color: theme.textTertiary }]}>
                  Nota de {nota.usuario} · {formatearFecha(nota.fecha)}
                </Text>
                <Text style={[estilosAtencion.texto, { color: theme.text }]}>{nota.comentario}</Text>
                <EstadoEnvio atencion={nota} theme={theme} onDescartar={onDescartarPendiente} />
              </View>
            ))}
          </View>
        )}

        {!!onRegularizar && puedeRegularizar && (
          <TouchableOpacity
            style={[estilosAtencion.boton, { borderColor: theme.primary + '73', backgroundColor: theme.primary + '1A' }]}
            onPress={() => onRegularizar(alerta)}
            activeOpacity={0.7}
          >
            <Timer size={14} color={theme.primary} />
            <Text style={[estilosAtencion.botonTexto, { color: theme.primary }]}>Regularizar horómetro</Text>
          </TouchableOpacity>
        )}

        {!!onAtender && alerta.atenciones !== undefined && (
          <TouchableOpacity
            style={[
              estilosAtencion.boton,
              atencion
                ? { borderColor: theme.border }
                : { borderColor: theme.success + '73', backgroundColor: theme.success + '1A' },
            ]}
            onPress={() => onAtender(alerta)}
            activeOpacity={0.7}
          >
            {atencion ? <MessageSquarePlus size={14} color={theme.primary} /> : <CheckCircle size={14} color={theme.success} />}
            <Text style={[estilosAtencion.botonTexto, { color: atencion ? theme.primary : theme.success }]}>
              {atencion ? 'Agregar nota' : 'Atender'}
            </Text>
          </TouchableOpacity>
        )}

        <Text style={[styles.fecha, { color: theme.textTertiary }]}>{formatearFecha(alerta.fecha)}</Text>
      </View>
    </View>
  );
};
