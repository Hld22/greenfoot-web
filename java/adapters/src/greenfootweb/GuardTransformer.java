package greenfootweb;

import java.util.HashSet;
import java.util.Set;
import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ClassVisitor;
import org.objectweb.asm.ClassWriter;
import org.objectweb.asm.Handle;
import org.objectweb.asm.Label;
import org.objectweb.asm.MethodVisitor;
import org.objectweb.asm.Opcodes;

/**
 * Adds two things to every method of a project class:
 * a {@link Guard#tick()} at method entry and before every backward jump, and
 * the current source position in {@link Guard#line}, because stack traces in
 * CheerpJ have no line numbers. Neither changes the operand stack between
 * instructions or the control flow, so the existing stack maps stay valid.
 */
final class GuardTransformer {
    private static final String GUARD = "greenfootweb/Guard";

    private GuardTransformer() { }

    /** classNumber identifies the class in {@link Guard#line}. */
    static byte[] transform(byte[] classFile, int classNumber) {
        ClassReader reader = new ClassReader(classFile);
        ClassWriter writer = new ClassWriter(reader, ClassWriter.COMPUTE_MAXS);
        reader.accept(new ClassVisitor(Opcodes.ASM9, writer) {
            @Override
            public MethodVisitor visitMethod(int access, String name, String desc, String sig, String[] ex) {
                MethodVisitor next = super.visitMethod(access, name, desc, sig, ex);
                return next == null ? null : new Method(next, classNumber);
            }
        }, 0);
        return writer.toByteArray();
    }

    private static final class Method extends MethodVisitor {
        private final Set<Label> seen = new HashSet<>();
        private final int classNumber;
        private int position = -1;
        private boolean pending;

        Method(MethodVisitor next, int classNumber) {
            super(Opcodes.ASM9, next);
            this.classNumber = classNumber;
        }

        private void tick() { super.visitMethodInsn(Opcodes.INVOKESTATIC, GUARD, "tick", "()V", false); }

        /** Written right before an instruction, never between a jump target and its stack map frame. */
        private void mark() {
            if (!pending) return;
            pending = false;
            super.visitLdcInsn(position);
            super.visitFieldInsn(Opcodes.PUTSTATIC, GUARD, "line", "I");
        }

        private boolean backward(Label fallback, Label[] targets) {
            boolean back = seen.contains(fallback);
            for (Label target : targets) back |= seen.contains(target);
            return back;
        }

        @Override public void visitCode() {
            super.visitCode();
            tick();
        }

        @Override public void visitLineNumber(int line, Label start) {
            super.visitLineNumber(line, start);
            position = classNumber << 16 | line & 0xffff;
            pending = true;
        }

        @Override public void visitLabel(Label label) {
            seen.add(label);
            super.visitLabel(label);
        }

        @Override public void visitJumpInsn(int opcode, Label label) {
            mark();
            if (seen.contains(label)) tick();
            super.visitJumpInsn(opcode, label);
        }

        @Override public void visitTableSwitchInsn(int min, int max, Label dflt, Label... labels) {
            mark();
            if (backward(dflt, labels)) tick();
            super.visitTableSwitchInsn(min, max, dflt, labels);
        }

        @Override public void visitLookupSwitchInsn(Label dflt, int[] keys, Label[] labels) {
            mark();
            if (backward(dflt, labels)) tick();
            super.visitLookupSwitchInsn(dflt, keys, labels);
        }

        @Override public void visitMethodInsn(int opcode, String owner, String name, String desc, boolean itf) {
            mark();
            super.visitMethodInsn(opcode, owner, name, desc, itf);
            // The callee may have been project code that left its own position behind.
            pending = position >= 0 && !owner.startsWith("java/");
        }

        @Override public void visitInsn(int opcode) { mark(); super.visitInsn(opcode); }
        @Override public void visitIntInsn(int opcode, int operand) { mark(); super.visitIntInsn(opcode, operand); }
        @Override public void visitVarInsn(int opcode, int index) { mark(); super.visitVarInsn(opcode, index); }
        @Override public void visitTypeInsn(int opcode, String type) { mark(); super.visitTypeInsn(opcode, type); }
        @Override public void visitLdcInsn(Object value) { mark(); super.visitLdcInsn(value); }
        @Override public void visitIincInsn(int index, int by) { mark(); super.visitIincInsn(index, by); }

        @Override public void visitFieldInsn(int opcode, String owner, String name, String desc) {
            mark();
            super.visitFieldInsn(opcode, owner, name, desc);
        }

        @Override public void visitInvokeDynamicInsn(String name, String desc, Handle handle, Object... args) {
            mark();
            super.visitInvokeDynamicInsn(name, desc, handle, args);
        }

        @Override public void visitMultiANewArrayInsn(String desc, int dimensions) {
            mark();
            super.visitMultiANewArrayInsn(desc, dimensions);
        }
    }
}
