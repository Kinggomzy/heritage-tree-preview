-- Runs once, on an empty development volume. Production uses 10-product-databases.sh.
CREATE ROLE gramps LOGIN PASSWORD 'change-me';
CREATE DATABASE gramps OWNER gramps;
