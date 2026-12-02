import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Order {
  created_at: string;
  display_status?: string;
  id: string;
  payment_status?: string;
  status: string;
  total: number;
  user_email: string;
}

interface RecentOrdersProps {
  orders: Order[];
}

function getStatusPresentation(status: string) {
  switch (status) {
    case "completed":
      return { className: "bg-green-500", label: "completed" };
    case "processing":
      return { className: "bg-blue-500", label: "processing" };
    case "awaiting_payment":
      return { className: "bg-yellow-500", label: "awaiting payment" };
    case "failed":
      return { className: "bg-red-500", label: "payment failed" };
    case "cancelled":
      return { className: "bg-red-500", label: "cancelled" };
    case "timeout":
      return { className: "bg-orange-500", label: "timed out" };
    case "pending":
    default:
      return { className: "bg-yellow-500", label: "pending" };
  }
}

export function RecentOrders({ orders }: RecentOrdersProps) {
  return (
    <Card className="animate-slide-up">
      <CardHeader>
        <CardTitle>Recent Orders</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const presentation = getStatusPresentation(
                order.display_status || order.status,
              );

              return (
                <TableRow key={order.id}>
                  <TableCell>{order.user_email}</TableCell>
                  <TableCell>KSh {order.total.toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge className={presentation.className}>
                      {presentation.label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(order.created_at).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
