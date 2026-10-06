export function courtReservationSourceBase(id: string, date: string, time: string): string;

export function buildCourtReservationTransactions(
  reservation: {
    id: string;
    court: string;
    duration: 60 | 90;
    name: string;
    surname: string;
    paymentMethod: "EFECTIVO" | "TRANSFERENCIA_BANCARIA";
  },
  date: string,
  time: string,
  price: number,
  cost: number,
  transactionDate: string,
): Array<{
  kind: "INGRESO" | "EGRESO";
  category: "CANCHA";
  concept: string;
  amount: number;
  duration_minutes: 60 | 90;
  payment_method: "EFECTIVO" | "TRANSFERENCIA_BANCARIA";
  transaction_date: string;
  source_type: "COURT_RESERVATION";
  source_id: string;
  source_key: string;
}>;
