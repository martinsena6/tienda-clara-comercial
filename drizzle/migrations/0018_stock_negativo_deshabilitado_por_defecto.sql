create or replace function public.confirm_order(
  p_order_id uuid,
  p_allow_negative boolean default false
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $f$
declare
  o record;
  it jsonb;
  v_cost numeric;
  v_qty int;
  v_pid uuid;
  v_total_cost numeric := 0;
  v_items jsonb := '[]'::jsonb;
begin
  if not public.is_staff(auth.uid()) then
    raise exception 'Sin permiso';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'Pedido no encontrado'; end if;
  if o.status <> 'pendiente' then raise exception 'El pedido ya no está pendiente'; end if;

  if not coalesce(p_allow_negative, false) then
    perform public.lock_and_check_product_stock(o.items);
  end if;

  for it in select * from jsonb_array_elements(o.items) loop
    v_pid := (it->>'product_id')::uuid;
    v_qty := (it->>'quantity')::int;
    v_cost := public.product_effective_cost(v_pid);
    v_total_cost := v_total_cost + v_cost * v_qty;
    v_items := v_items || jsonb_build_array(it || jsonb_build_object('unit_cost', v_cost));
    perform public.consume_product_stock(v_pid, v_qty, 'Venta confirmada #' || o.number, auth.uid());
  end loop;

  update public.orders
  set status = 'confirmado',
      confirmed_at = now(),
      items = v_items,
      cost_total = v_total_cost
  where id = p_order_id;
end
$f$;

create or replace function public.create_counter_sale(
  p_items jsonb,
  p_note text default '',
  p_allow_negative boolean default false
)
returns table(order_number int, order_total numeric)
language plpgsql
security definer
set search_path to 'public'
as $f$
declare
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_cost numeric := 0;
  it record;
  p record;
  v_num int;
  v_price numeric;
  v_uc numeric;
  v_stock int;
begin
  if not public.is_staff(auth.uid()) then raise exception 'Sin permiso'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 60 then
    raise exception 'Venta sin productos';
  end if;

  if not coalesce(p_allow_negative, false) then
    perform public.lock_and_check_product_stock(p_items);
  end if;

  v_num := nextval('public.orders_number_seq');
  for it in
    select
      (i->>'product_id')::uuid as pid,
      (i->>'quantity')::int as qty,
      nullif(i->>'unit_price', '')::numeric as up
    from jsonb_array_elements(p_items) i
  loop
    if it.qty is null or it.qty < 1 or it.qty > 999 then raise exception 'Cantidad inválida'; end if;
    select id, name, price into p from public.products where id = it.pid;
    if p.id is null then raise exception 'Producto inexistente'; end if;

    v_stock := public.product_effective_stock(it.pid);
    if not coalesce(p_allow_negative, false) and v_stock < it.qty then
      raise exception 'Stock insuficiente: % (hay %, pedido %)', p.name, v_stock, it.qty;
    end if;

    v_price := coalesce(it.up, p.price);
    if v_price < 0 then raise exception 'Precio inválido'; end if;
    v_uc := public.product_effective_cost(it.pid);
    v_items := v_items || jsonb_build_object(
      'product_id', p.id,
      'name', p.name,
      'quantity', it.qty,
      'unit_price', v_price,
      'unit_cost', v_uc
    );
    v_total := v_total + it.qty * v_price;
    v_cost := v_cost + it.qty * v_uc;
    perform public.consume_product_stock(it.pid, it.qty, 'Venta mostrador #' || v_num, auth.uid());
  end loop;

  insert into public.orders (
    number, customer_name, items, total, status, channel, confirmed_at, cost_total, notes
  )
  values (
    v_num, 'Venta mostrador', v_items, v_total, 'confirmado', 'local', now(), v_cost,
    left(coalesce(p_note, ''), 300)
  );
  return query select v_num, v_total;
end
$f$;
