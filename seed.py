"""
Script de inicialización de la base de datos.
Crea las tablas y carga datos de ejemplo para poder probar el sistema
de inmediato (roles, usuarios, laboratorios, medicamentos y lotes).

Uso:
    python seed.py
"""
from datetime import date, timedelta
from app import app
from extensions import db
from models import Rol, Usuario, Laboratorio, Medicamento, Lote


def run():
    with app.app_context():
        db.drop_all()
        db.create_all()

        # --- Roles ---
        # Se maneja un esquema simple de 2 roles, tal como en un punto de venta
        # real de farmacia:
        #   - Administrador: acceso total (usuarios, laboratorios, medicamentos,
        #     lotes, compras, ventas y reportes).
        #   - Cajero: solo registra ventas en el punto de venta y consulta stock
        #     y alertas de vencimiento, sin poder modificar el catálogo.
        roles_data = [
            ("Administrador", "Acceso total al sistema: usuarios, laboratorios, medicamentos, lotes, compras y ventas."),
            ("Cajero", "Registra ventas en el punto de venta y consulta stock/alertas de vencimiento."),
        ]
        roles = {}
        for nombre, desc in roles_data:
            rol = Rol(nombre=nombre, descripcion=desc)
            db.session.add(rol)
            roles[nombre] = rol
        db.session.flush()

        # --- Usuarios de prueba (contraseña igual al usuario, ver tabla abajo) ---
        usuarios_data = [
            ("Administrador General", "admin@inkafarma.pe", "admin123", "Administrador"),
            ("Luis Cajero", "cajero@inkafarma.pe", "cajero123", "Cajero"),
        ]
        for nombre, email, password, rol_nombre in usuarios_data:
            u = Usuario(nombre=nombre, email=email, rol_id=roles[rol_nombre].id)
            u.set_password(password)
            db.session.add(u)
        db.session.flush()

        # --- Laboratorios ---
        laboratorios_data = [
            ("Laboratorios Bagó", "20100123456", "01-4567890", "contacto@bago.com.pe", "Av. Argentina 2350, Lima"),
            ("Farmindustria S.A.", "20200234567", "01-2345678", "ventas@farmindustria.pe", "Av. Colonial 1450, Lima"),
            ("Genfar Perú", "20300345678", "01-3456789", "pedidos@genfar.pe", "Av. La Molina 890, Lima"),
        ]
        labs = {}
        for nombre, ruc, tel, email, dir_ in laboratorios_data:
            lab = Laboratorio(nombre=nombre, ruc=ruc, telefono=tel, email=email, direccion=dir_)
            db.session.add(lab)
            labs[nombre] = lab
        db.session.flush()

        # --- Medicamentos ---
        medicamentos_data = [
            ("MED-0001", "Paracetamol 500mg x100", "Laboratorios Bagó", "Analgésicos", "Tabletas", "Caja", 8.5, 15.9, False, 20),
            ("MED-0002", "Ibuprofeno 400mg x30", "Farmindustria S.A.", "Antiinflamatorios", "Tabletas", "Caja", 6.2, 12.5, False, 15),
            ("MED-0003", "Amoxicilina 500mg x21", "Genfar Perú", "Antibióticos", "Cápsulas", "Caja", 9.0, 18.0, True, 10),
            ("MED-0004", "Loratadina 10mg x20", "Laboratorios Bagó", "Antialérgicos", "Tabletas", "Caja", 5.0, 10.5, False, 15),
            ("MED-0005", "Omeprazol 20mg x28", "Farmindustria S.A.", "Gastrointestinal", "Cápsulas", "Caja", 7.8, 16.0, False, 12),
            ("MED-0006", "Amoxicilina + Ácido Clavulánico 875mg x14", "Genfar Perú", "Antibióticos", "Tabletas", "Caja", 22.0, 39.9, True, 8),
            ("MED-0007", "Salbutamol Inhalador 100mcg", "Farmindustria S.A.", "Respiratorio", "Inhalador", "Unidad", 14.0, 27.9, True, 10),
            ("MED-0008", "Vitamina C 1g x20 efervescente", "Laboratorios Bagó", "Vitaminas", "Tabletas", "Caja", 10.5, 19.9, False, 25),
        ]
        meds = {}
        for cod, nombre, lab_nombre, cat, pres, uni, pc, pv, receta, minimo in medicamentos_data:
            m = Medicamento(
                codigo=cod, nombre=nombre, laboratorio_id=labs[lab_nombre].id, categoria=cat,
                presentacion=pres, unidad_medida=uni, precio_compra=pc, precio_venta=pv,
                requiere_receta=receta, stock_minimo=minimo,
            )
            db.session.add(m)
            meds[cod] = m
        db.session.flush()

        # --- Lotes: algunos vigentes, algunos por vencer, uno vencido y uno con stock crítico ---
        hoy = date.today()
        lotes_data = [
            ("MED-0001", "LT-1001", hoy + timedelta(days=365), 200, 200, 8.5),
            ("MED-0001", "LT-1002", hoy + timedelta(days=15), 50, 12, 8.5),      # próximo a vencer + stock bajo
            ("MED-0002", "LT-2001", hoy + timedelta(days=200), 100, 80, 6.2),
            ("MED-0003", "LT-3001", hoy + timedelta(days=-5), 40, 10, 9.0),      # vencido
            ("MED-0003", "LT-3002", hoy + timedelta(days=180), 60, 60, 9.0),
            ("MED-0004", "LT-4001", hoy + timedelta(days=10), 30, 5, 5.0),       # próximo a vencer + stock crítico
            ("MED-0005", "LT-5001", hoy + timedelta(days=300), 150, 150, 7.8),
            ("MED-0006", "LT-6001", hoy + timedelta(days=25), 20, 3, 22.0),      # crítico
            ("MED-0007", "LT-7001", hoy + timedelta(days=400), 40, 40, 14.0),
            ("MED-0008", "LT-8001", hoy + timedelta(days=90), 100, 90, 10.5),
        ]
        for cod, numero, venc, cant_ini, cant_act, precio in lotes_data:
            lote = Lote(
                medicamento_id=meds[cod].id, numero_lote=numero, fecha_fabricacion=hoy - timedelta(days=100),
                fecha_vencimiento=venc, cantidad_inicial=cant_ini, cantidad_actual=cant_act,
                precio_compra_unitario=precio,
            )
            db.session.add(lote)

        db.session.commit()

        print("\n✅ Base de datos inicializada correctamente.\n")
        print("Usuarios de prueba creados:")
        print("-" * 70)
        for nombre, email, password, rol_nombre in usuarios_data:
            print(f"  Rol: {rol_nombre:<15} | Email: {email:<28} | Password: {password}")
        print("-" * 70)


if __name__ == "__main__":
    run()
