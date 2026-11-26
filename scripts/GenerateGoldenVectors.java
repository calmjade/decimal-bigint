import java.io.IOException;
import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Generates golden cross-verification test vectors using Java's BigDecimal and MathContext.DECIMAL128.
 * Writes output to tests/golden-vectors.json.
 */
public class GenerateGoldenVectors {

    private static final RoundingMode[] MODES = {
        RoundingMode.HALF_UP,
        RoundingMode.HALF_EVEN,
        RoundingMode.DOWN,
        RoundingMode.UP,
        RoundingMode.CEILING,
        RoundingMode.FLOOR
    };

    private static String canonical(BigDecimal bd) {
        if (bd.compareTo(BigDecimal.ZERO) == 0) {
            return "0";
        }
        return bd.stripTrailingZeros().toPlainString();
    }

    private static String jsonStr(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }

    private static String roundVector(String id, String input, int scale, RoundingMode mode) {
        BigDecimal bd = new BigDecimal(input);
        BigDecimal res = bd.setScale(scale, mode);
        return String.format(
            "  {\"id\": %s, \"op\": \"round\", \"input\": %s, \"scale\": %d, \"mode\": %s, \"expected\": %s}",
            jsonStr(id), jsonStr(input), scale, jsonStr(mode.name()), jsonStr(canonical(res))
        );
    }

    private static String divVector(String id, String a, String b, int scale, RoundingMode mode) {
        BigDecimal da = new BigDecimal(a);
        BigDecimal db = new BigDecimal(b);
        BigDecimal res = da.divide(db, scale, mode);
        return String.format(
            "  {\"id\": %s, \"op\": \"div\", \"a\": %s, \"b\": %s, \"scale\": %d, \"mode\": %s, \"expected\": %s}",
            jsonStr(id), jsonStr(a), jsonStr(b), scale, jsonStr(mode.name()), jsonStr(canonical(res))
        );
    }

    private static String arithVector(String id, String op, String a, String b) {
        BigDecimal da = new BigDecimal(a);
        BigDecimal db = new BigDecimal(b);
        BigDecimal res;
        switch (op) {
            case "add": res = da.add(db); break;
            case "sub": res = da.subtract(db); break;
            case "mul": res = da.multiply(db); break;
            default: throw new IllegalArgumentException("Unknown op: " + op);
        }
        return String.format(
            "  {\"id\": %s, \"op\": %s, \"a\": %s, \"b\": %s, \"expected\": %s}",
            jsonStr(id), jsonStr(op), jsonStr(a), jsonStr(b), jsonStr(canonical(res))
        );
    }

    private static String pipelineVector(
        String id, String a, String b, String c, int scale, RoundingMode mode
    ) {
        BigDecimal da = new BigDecimal(a);
        BigDecimal db = new BigDecimal(b);
        BigDecimal dc = new BigDecimal(c);
        BigDecimal res = da.multiply(db).divide(dc, MathContext.DECIMAL128).setScale(scale, mode);
        return String.format(
            "  {\"id\": %s, \"op\": \"pipeline_mul_div_round\", \"a\": %s, \"b\": %s, \"c\": %s, \"scale\": %d, \"mode\": %s, \"expected\": %s}",
            jsonStr(id), jsonStr(a), jsonStr(b), jsonStr(c), scale, jsonStr(mode.name()), jsonStr(canonical(res))
        );
    }

    public static void main(String[] args) throws IOException {
        List<String> vectors = new ArrayList<>();
        int idx = 1;

        // 1. Positive & negative rounding across all 6 modes (scale = 2 and scale = 0)
        String[] roundScale2Inputs = {
            "0.000", "1.235", "-1.235", "1.245", "-1.245",
            "0.995", "-0.995", "9.995", "-9.995", "1.001", "-1.001"
        };
        for (String val : roundScale2Inputs) {
            for (RoundingMode mode : MODES) {
                vectors.add(roundVector("round_s2_" + (idx++), val, 2, mode));
            }
        }

        // 2. Integer boundary ties (scale = 0) across all 6 modes
        String[] roundScale0Inputs = {"0.5", "-0.5", "1.5", "-1.5", "2.5", "-2.5"};
        for (String val : roundScale0Inputs) {
            for (RoundingMode mode : MODES) {
                vectors.add(roundVector("round_s0_" + (idx++), val, 0, mode));
            }
        }

        // 3. Negative scales (-1, -2, -3) across all 6 modes
        String[] negScaleInputs = {"149.5", "-149.5", "150", "-150", "250", "-250", "350", "-350", "100.01", "-100.01"};
        for (String val : negScaleInputs) {
            for (RoundingMode mode : MODES) {
                vectors.add(roundVector("round_neg2_" + (idx++), val, -2, mode));
            }
        }
        String[] negScale1And3Inputs = {"15", "-15", "25", "-25", "1499.99", "-1499.99", "1500", "-1500", "2500", "-2500"};
        for (String val : negScale1And3Inputs) {
            int s = val.length() >= 4 ? -3 : -1;
            for (RoundingMode mode : MODES) {
                vectors.add(roundVector("round_neg13_" + (idx++), val, s, mode));
            }
        }

        // 4. Division across all 6 modes & scales (including negative divisors and negative scales)
        String[][] divCases = {
            {"1", "3", "2"},
            {"-1", "3", "2"},
            {"10", "4", "0"},
            {"-10", "4", "0"},
            {"14", "4", "0"},
            {"-14", "4", "0"},
            {"100", "-3", "4"},
            {"-100", "-3", "4"},
            {"1000", "3", "-2"},
            {"-1000", "3", "-2"},
            {"1.23e-4", "0.007", "6"}
        };
        for (String[] dc : divCases) {
            int s = Integer.parseInt(dc[2]);
            for (RoundingMode mode : MODES) {
                vectors.add(divVector("div_" + (idx++), dc[0], dc[1], s, mode));
            }
        }
        // High-precision default-scale (24, DOWN) division checks
        vectors.add(divVector("div_p24_" + (idx++), "1", "3", 24, RoundingMode.DOWN));
        vectors.add(divVector("div_p24_" + (idx++), "1", "2", 24, RoundingMode.DOWN));
        vectors.add(divVector("div_p24_" + (idx++), "22", "7", 24, RoundingMode.DOWN));

        // 5. Exact arithmetic (add, sub, mul) including scientific notation and >128-bit precision
        vectors.add(arithVector("arith_" + (idx++), "add", "0.1", "0.2"));
        vectors.add(arithVector("arith_" + (idx++), "add", "1.23e-4", "0.000877"));
        vectors.add(arithVector("arith_" + (idx++), "add", "99999999999999999999.99", "0.01"));
        vectors.add(arithVector("arith_" + (idx++), "sub", "100000000000000000000", "0.00000001"));
        vectors.add(arithVector("arith_" + (idx++), "sub", "-1.5e3", "250.75"));
        vectors.add(arithVector("arith_" + (idx++), "mul", "12345678901234567890.123456789", "9876543210.987654321"));
        vectors.add(arithVector("arith_" + (idx++), "mul", "1.23e-5", "-4e3"));
        vectors.add(arithVector("arith_" + (idx++), "mul", "0.000000000001", "0.000000000001"));

        // 6. DECIMAL128 multi-step financial pipelines: a * b / c -> round(scale, mode)
        String[][] pipelines = {
            {"10000.00", "0.0435", "365", "2"},
            {"-10000.00", "0.0435", "365", "2"},
            {"123456789.12", "0.0675", "1.06", "2"},
            {"999999.99", "7.2345", "100", "2"},
            {"15432.10", "1.0825", "1", "-2"},
            {"-15432.10", "1.0825", "1", "-2"},
            {"500000", "35", "10000", "-2"},
            {"-500000", "35", "10000", "-2"},
            {"14950", "1", "100", "-2"},
            {"-14950", "1", "100", "-2"}
        };
        for (String[] p : pipelines) {
            int s = Integer.parseInt(p[3]);
            vectors.add(pipelineVector("pipe_hu_" + (idx++), p[0], p[1], p[2], s, RoundingMode.HALF_UP));
            vectors.add(pipelineVector("pipe_he_" + (idx++), p[0], p[1], p[2], s, RoundingMode.HALF_EVEN));
        }

        String json = "[\n" + String.join(",\n", vectors) + "\n]\n";
        Path out = Path.of("tests", "golden-vectors.json");
        Files.createDirectories(out.getParent());
        Files.writeString(out, json, StandardCharsets.UTF_8);
        System.out.println("Generated " + vectors.size() + " golden vectors -> " + out.toAbsolutePath());
    }
}
