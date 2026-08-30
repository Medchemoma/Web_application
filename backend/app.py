import os
from decimal import Decimal

import mysql.connector
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)


def get_db_connection():
    return mysql.connector.connect(
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        database=os.getenv("MYSQL_DATABASE", "ecommerce_db"),
    )


def product_to_dict(row):
    return {
        "id": row[0],
        "name": row[1],
        "description": row[2],
        "price": float(row[3]),
        "image_url": row[4],
    }


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/api/products")
def get_products():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, name, description, price, image_url FROM products ORDER BY id ASC"
    )
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify([product_to_dict(row) for row in rows])


@app.post("/api/orders")
def create_order():
    payload = request.get_json(silent=True) or {}
    customer_name = str(payload.get("customer_name", "")).strip()
    items = payload.get("items", [])

    if not customer_name:
        return jsonify({"error": "customer_name is required"}), 400
    if not isinstance(items, list) or not items:
        return jsonify({"error": "items must be a non-empty list"}), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    total = Decimal("0.00")
    normalized_items = []
    for item in items:
        product_id = int(item.get("product_id", 0))
        quantity = int(item.get("quantity", 0))
        if product_id <= 0 or quantity <= 0:
            cursor.close()
            conn.close()
            return jsonify({"error": "invalid product_id or quantity"}), 400

        cursor.execute("SELECT price FROM products WHERE id = %s", (product_id,))
        product_row = cursor.fetchone()
        if not product_row:
            cursor.close()
            conn.close()
            return jsonify({"error": f"product {product_id} not found"}), 404

        line_price = Decimal(str(product_row[0])) * quantity
        total += line_price
        normalized_items.append((product_id, quantity, Decimal(str(product_row[0]))))

    cursor.execute(
        "INSERT INTO orders (customer_name, total_amount) VALUES (%s, %s)",
        (customer_name, total),
    )
    order_id = cursor.lastrowid

    for product_id, quantity, unit_price in normalized_items:
        cursor.execute(
            """
            INSERT INTO order_items (order_id, product_id, quantity, unit_price)
            VALUES (%s, %s, %s, %s)
            """,
            (order_id, product_id, quantity, unit_price),
        )

    conn.commit()
    cursor.close()
    conn.close()

    return jsonify(
        {
            "message": "order created",
            "order_id": order_id,
            "total_amount": float(total),
        }
    ), 201


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)
