export type CourtReservationFinanceInput = {
  id: string;
  court: string;
  duration: 60 | 90;
  name: string;
  surname: string;
  paymentMethod: "EFECTIVO" | "TRANSFERENCIA_BANCARIA";
};

export function courtReservationSourceBase(id: string, date: string, time: string) {
  return `COURT-${id}-${date}-${time}`;
}

export function buildCourtReservationTransactions(
  reservation: CourtReservationFinanceInput,
  date: string,
  time: string,
  price: number,
  cost: number,
  transactionDate: string,
) {
  const sourceBase = courtReservationSourceBase(reservation.id, date, time);
  return [
    {
      kind: "INGRESO",
      category: "CANCHA",
      concept: `Reserva ${reservation.court} · ${reservation.duration} min · ${reservation.name} ${reservation.surname}`,
      amount: price,
      duration_minutes: reservation.duration,
      payment_method: reservation.paymentMethod,
      transaction_date: transactionDate,
      source_type: "COURT_RESERVATION",
      source_id: reservation.id,
      source_key: sourceBase + "-IN",
    },
    {
      kind: "EGRESO",
      category: "CANCHA",
      concept: `Costo ${reservation.court} · ${reservation.duration} min`,
      amount: cost,
      duration_minutes: reservation.duration,
      payment_method: "TRANSFERENCIA_BANCARIA",
      transaction_date: transactionDate,
      source_type: "COURT_RESERVATION",
      source_id: reservation.id,
      source_key: sourceBase + "-OUT",
    },
  ] as const;
}
